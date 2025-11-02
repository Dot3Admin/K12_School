import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { db } from './db';
import { agentDocumentChunks, documents } from '../shared/schema';
import { eq } from 'drizzle-orm';
import { analyzeDocument } from './openai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

interface ProcessedDocument {
  text: string;
  tables: any[];
  images: any[];
  formulas: any[];
  metadata: any;
}

interface RAGChunk {
  text: string;
  chunk_index: number;
  char_count: number;
  word_count: number;
  keywords: string[];
  metadata: any;
}

export async function processDocument(filePath: string, documentId: number, agentId: number, originalName?: string): Promise<{ success: boolean; chunks?: number; text?: string; analysis?: any; error?: string }> {
  try {
    console.log(`[Document Processor] Processing document: ${filePath} (original: ${originalName})`);
    
    // Step 1: Extract text and metadata from document
    const processedDoc = await extractDocumentContent(filePath, originalName);
    
    if (!processedDoc || !processedDoc.text) {
      throw new Error('No text content extracted from document');
    }
    
    console.log(`[Document Processor] Extracted ${processedDoc.text.length} characters`);
    
    // Step 2: Analyze document with OpenAI
    console.log(`[Document Processor] Analyzing document with OpenAI...`);
    const analysis = await analyzeDocument(processedDoc.text, originalName || 'document');
    console.log(`[Document Processor] OpenAI analysis complete: ${analysis.summary?.substring(0, 100)}...`);
    
    // Step 3: Update document with analysis results (if documentId exists)
    if (documentId > 0) {
      await db.update(documents)
        .set({
          description: analysis.summary
        })
        .where(eq(documents.id, documentId));
      console.log(`[Document Processor] Updated document ${documentId} with OpenAI analysis`);
    }
    
    // Step 4: Generate RAG chunks (only if documentId > 0)
    if (documentId > 0) {
      const chunks = await generateRAGChunks(processedDoc);
      console.log(`[Document Processor] Generated ${chunks.length} RAG chunks`);
      
      // Step 5: Save chunks to database
      await saveChunksToDatabase(chunks, documentId, agentId);
      console.log(`[Document Processor] Saved ${chunks.length} chunks to database`);
      
      return {
        success: true,
        chunks: chunks.length,
        text: processedDoc.text,
        analysis
      };
    } else {
      // If documentId is 0, just return text and analysis without saving
      return {
        success: true,
        text: processedDoc.text,
        analysis
      };
    }
    
  } catch (error) {
    console.error('[Document Processor] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

async function extractDocumentContent(filePath: string, originalName?: string): Promise<ProcessedDocument> {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, 'document_processor', 'extract_document.py');
    
    // Create the Python script if it doesn't exist
    const scriptDir = path.dirname(pythonScript);
    if (!fs.existsSync(scriptDir)) {
      fs.mkdirSync(scriptDir, { recursive: true });
    }
    
    // Create a simple Python script that uses the processors
    const extractScript = `
import sys
import json
import os
sys.path.insert(0, os.path.dirname(__file__))

from processors import get_processor

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No file path provided"}))
        sys.exit(1)
    
    file_path = sys.argv[1]
    original_name = sys.argv[2] if len(sys.argv) > 2 else None
    
    try:
        processor = get_processor(file_path, original_name)
        result = processor.process(file_path)
        print(json.dumps(result, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)

if __name__ == "__main__":
    main()
`;
    
    fs.writeFileSync(pythonScript, extractScript);
    
    // Pass original filename if available to help with file type detection
    const args = [pythonScript, filePath];
    if (originalName) {
      args.push(originalName);
    }
    
    const python = spawn('python3', args, {
      env: { ...process.env }
    });
    
    let stdout = '';
    let stderr = '';
    
    python.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    python.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    python.on('close', (code) => {
      if (code !== 0) {
        console.error('[Python] stderr:', stderr);
        reject(new Error(`Python process exited with code ${code}: ${stderr}`));
        return;
      }
      
      try {
        const result = JSON.parse(stdout);
        
        if (result.error) {
          reject(new Error(result.error));
          return;
        }
        
        resolve(result as ProcessedDocument);
      } catch (error) {
        reject(new Error(`Failed to parse Python output: ${error}`));
      }
    });
  });
}

async function generateRAGChunks(processedDoc: ProcessedDocument): Promise<RAGChunk[]> {
  return new Promise((resolve, reject) => {
    const pythonScript = path.join(__dirname, 'document_processor', 'generate_chunks.py');
    
    // Create the RAG generation script - reads from stdin to avoid arg size limits
    const ragScript = `
import sys
import json
import os
sys.path.insert(0, os.path.dirname(__file__))

from generators.rag_generator import RAGGenerator

def main():
    try:
        # Read from stdin instead of command-line args
        input_data = sys.stdin.read()
        processed_doc = json.loads(input_data)
        
        generator = RAGGenerator(chunking_strategy='semantic', min_chunk_size=200, max_chunk_size=800)
        chunks = generator.generate_chunks(processed_doc)
        print(json.dumps(chunks, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
`;
    
    fs.writeFileSync(pythonScript, ragScript);
    
    // Spawn without args, will pipe to stdin
    const python = spawn('python3', [pythonScript], {
      env: { ...process.env }
    });
    
    let stdout = '';
    let stderr = '';
    
    // Pipe the JSON to stdin to avoid OS arg size limits
    python.stdin.write(JSON.stringify(processedDoc));
    python.stdin.end();
    
    python.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    python.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    python.on('close', (code) => {
      if (code !== 0) {
        console.error('[Python RAG] stderr:', stderr);
        reject(new Error(`Python RAG process exited with code ${code}: ${stderr}`));
        return;
      }
      
      try {
        const chunks = JSON.parse(stdout);
        
        if (chunks.error) {
          reject(new Error(chunks.error));
          return;
        }
        
        resolve(chunks as RAGChunk[]);
      } catch (error) {
        reject(new Error(`Failed to parse Python RAG output: ${error}`));
      }
    });
  });
}

async function saveChunksToDatabase(chunks: RAGChunk[], documentId: number, agentId: number): Promise<void> {
  // Delete existing chunks for this document
  await db.delete(agentDocumentChunks).where(eq(agentDocumentChunks.documentId, documentId));
  
  // Insert new chunks
  for (const chunk of chunks) {
    await db.insert(agentDocumentChunks).values({
      documentId,
      agentId,
      chunkIndex: chunk.chunk_index,
      content: chunk.text,
      keywords: chunk.keywords || [],
      metadata: chunk.metadata || {}
    });
  }
}

export async function searchDocumentChunks(agentId: number, query: string, limit: number = 5): Promise<any[]> {
  try {
    // Simple keyword-based search
    const queryKeywords = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    
    // Get all chunks for this agent
    const allChunks = await db
      .select()
      .from(agentDocumentChunks)
      .where(eq(agentDocumentChunks.agentId, agentId));
    
    // Score chunks based on keyword matches
    const scoredChunks = allChunks.map((chunk: any) => {
      const content = chunk.content.toLowerCase();
      const chunkKeywords = (chunk.keywords as string[]) || [];
      
      let score = 0;
      
      // Score based on query keywords in content
      for (const keyword of queryKeywords) {
        if (content.includes(keyword)) {
          score += 2;
        }
      }
      
      // Score based on query keywords in extracted keywords
      for (const keyword of queryKeywords) {
        if (chunkKeywords.some(k => k.toLowerCase().includes(keyword))) {
          score += 3;
        }
      }
      
      return { ...chunk, score };
    });
    
    // Sort by score and return top results
    const topChunks = scoredChunks
      .filter((c: any) => c.score > 0)
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, limit);
    
    return topChunks;
    
  } catch (error) {
    console.error('[Document Search] Error:', error);
    return [];
  }
}
