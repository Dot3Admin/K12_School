-- Create agent_document_chunks table for RAG-based document retrieval
CREATE TABLE IF NOT EXISTS "agent_document_chunks" (
	"id" serial PRIMARY KEY NOT NULL,
	"document_id" integer NOT NULL,
	"agent_id" integer NOT NULL,
	"chunk_index" integer NOT NULL,
	"content" text NOT NULL,
	"keywords" jsonb DEFAULT '[]'::jsonb,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now()
);

-- Add foreign key constraints
ALTER TABLE "agent_document_chunks" ADD CONSTRAINT "agent_document_chunks_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "agent_document_chunks" ADD CONSTRAINT "agent_document_chunks_agent_id_agents_id_fk" FOREIGN KEY ("agent_id") REFERENCES "agents"("id") ON DELETE cascade ON UPDATE no action;

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS "idx_chunks_document" ON "agent_document_chunks" ("document_id");
CREATE INDEX IF NOT EXISTS "idx_chunks_agent" ON "agent_document_chunks" ("agent_id");
