# LoBo - University AI Chatbot System

## Overview
LoBo is a Korean university AI chatbot system designed to provide intelligent assistance to students and faculty. It features a modern, mobile-first React frontend with real-time chat, document analysis, and comprehensive agent management. Built as a full-stack TypeScript application, LoBo aims to provide seamless multilingual support, advanced document handling, and personalized AI interactions for an enhanced educational experience. Key capabilities include advanced character orchestration for dynamic multi-agent debates, a "Canon Lock" mode for theologically strict responses, and an intuitive card-based home layout for navigation.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### Frontend
- **Framework**: React 18 with TypeScript, Vite.
- **UI Toolkit**: Radix UI components styled with Tailwind CSS for responsive, mobile-first design.
- **State Management**: TanStack Query.
- **Routing**: Wouter.
- **UI/UX Decisions**: Apple Messages-inspired chat UI, clean flat design for login and admin interfaces, adaptive color scheme, standardized modals, consistent button styling, and a Windows Phone Live Tile aesthetic for the card-based home layout with 3D flip animations and real-time message previews. Supports customizable grid-based card layouts, folder organization, shortcut cards, and drag-and-drop editing with comprehensive icon and color customization.

### Backend
- **Runtime**: Node.js with Express.js (TypeScript, ES modules).
- **Authentication**: Replit Auth with session-based authentication.
- **File Processing**: Multer for file uploads (TXT, DOC, DOCX, PPT, PPTX, PDF). Tesseract OCR for scanned document text extraction.
- **API Integration**: OpenAI GPT-4o, OpenAI Vision API (optional, for advanced image analysis).
- **Data Flow**: OAuth user authentication, agent selection, OpenAI-powered message processing with context, AI-driven document analysis and storage, contextual response generation, and real-time state synchronization.
- **Core Features**:
    - **Agent System**: Category-based agents with custom icons/colors, multilingual support, and expertise-based @mention routing.
    - **Chat Interface**: Real-time messaging, document integration, message reactions, notifications, and streaming responses. Supports 1:1 and group chats.
    - **Document Processing**: AI summarization, key point extraction, full-text indexing, and agent-linked contextual responses. OCR support for scanned PDFs (Tesseract). Optional Vision API for advanced visual content analysis (diagrams, maps, charts).
    - **Authentication & Authorization**: Role-based access control and secure session management.
    - **Master Admin System**: Dashboard for system monitoring, user/agent/document/organization management, QA logs, and bulk operations.
    - **Bulletin Board System**: Full bulletin board with role-based permissions. Board creation and editing restricted to admins (agent_admin, operation_admin, master_admin). Post creation restricted to admins, but post editing/deletion available to both post authors and admins. Regular users have read-only access. Integrated with card layout system for seamless board-to-card workflow.
    - **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection.
    - **Group Chat Management**: Participant notifications, user removal, and leave functionality.
    - **AI Response Enhancement**: Advanced conversational diversity, context-aware personalized interactions, and robust handling of incomplete responses.
    - **Knowledge Boundary System**: Intelligent response routing to assess agent expertise limits.
    - **Multi-Turn Conversation System**: Sequential orchestration with duplicate response prevention, fingerprint-based cache, and fallback mechanisms.
    - **User Profile System**: Comprehensive profile management for personalized, culturally-aware AI interactions.
    - **Advanced Character Orchestration**: Includes interaction probabilities, mandatory cross-character mentions, writing style libraries, strong opposition system, and a two-stage anchor system for dynamic multi-agent debates.
    - **Canon Lock Mode**: Ensures theologically strict responses rooted in biblical canon.
    - **AI Character Recommendation**: Multi-language recommendations with diversity based on Era/Reality × Perspective/Stance × Role/Position, including "Ordinary Person Characters" across a 4-level maturity system.
    - **Descriptive Persona Architecture**: Preserves character authenticity using a priority hierarchy (character_thinking > tone_relationship > tone_intensity), prohibited phrases, and tone audit logging.
    - **Dynamic Dialogue Template v3**: Advanced conversational rhythm and emotional connectivity system for multi-character debates.
    - **Scenario-Based Turn Management**: Combines static relationship matrices with dynamic scenario summaries (triggered at 4000 tokens) to enhance multi-agent conversations, integrating summarized context into AI prompts.

### Database
- **ORM**: Drizzle ORM.
- **Database**: PostgreSQL (Neon serverless).
- **Session Storage**: PostgreSQL-based.
- **Schema**: Supports users, agents, conversations, messages, documents, card folders, and card layouts.

## External Dependencies
- **OpenAI API**: For GPT-4o language models and Vision API (optional).
- **Neon Database**: Serverless PostgreSQL hosting.
- **Replit Auth**: Authentication service.
- **TypeScript**: Primary development language.
- **Drizzle ORM / Drizzle Kit**: Database interaction and migrations.
- **Tailwind CSS**: Utility-first CSS framework.
- **Radix UI**: Accessible UI component library.
- **Lucide React**: Icon library.
- **Tesseract OCR**: For scanned document text extraction (pytesseract, pdf2image).
- **Poppler**: PDF to image conversion for OCR processing.

## Recent Changes (November 2025)
### OCR Integration
- Added Tesseract OCR support for scanned PDF documents
- Automatic detection of text-less PDF pages (< 50 characters)
- Bilingual support (Korean + English)
- Python packages: pytesseract, Pillow, pdf2image
- System dependencies: tesseract, poppler

### Vision API Preparation (Optional Feature)
- Created Vision API interface in openai.ts
- Functions: analyzeImageWithVision(), analyzePDFPageImage()
- Disabled by default, enable with ENABLE_VISION_API=true
- Use cases: diagrams, maps, charts, complex tables, visual content analysis

### RAG System Overhaul with Semantic Search (November 2025)
- **Problem Solved**: Agents couldn't find uploaded documents with multilingual queries (e.g., "파리 메트로" couldn't find "Paris Metro.pdf")
- **Solution**: Implemented embedding-based vector search using OpenAI text-embedding-3-large (3072 dimensions)
- **Key Features**:
  * PostgreSQL pgvector extension for vector similarity search
  * Automatic embedding generation for all document chunks during upload
  * Hybrid search combining keyword matching (40%) + semantic similarity (60%)
  * Summary and metadata chunks for conceptual queries
  * Multilingual query support (Korean queries find English documents and vice versa)
  * **Token optimization**: Reduced search results (5→3), smaller chunks (800→500 chars), smart truncation (400 chars max)
  * **Smart Truncation**: Preserves sentence boundaries (.!?。！？\n) with 50% minimum retention fallback to maintain answer quality
- **Files Modified**:
  * `shared/schema.ts`: Added `embedding` column (vector(3072)) to agentDocumentChunks
  * `server/openai.ts`: Added `generateEmbedding()` function
  * `server/documentProcessor.ts`: 
    - `processDocument()`: Creates summary/metadata chunks (chunk_index -1, -2)
    - `saveChunksToDatabase()`: Auto-generates embeddings for all chunks
    - `searchDocumentChunks()`: Hybrid search with cosine similarity + smart truncation for token efficiency
    - `smartTruncate()`: Language-aware sentence boundary detection for truncation
    - Chunk generation: max_chunk_size reduced from 800 to 500 characters
  * `server/migrate-embeddings.ts`: One-time migration script for existing chunks
- **Performance**: ~$0.0003 per document for embeddings (OpenAI text-embedding-3-large)
- **Test Results**: Korean query "파리 메트로" successfully retrieves English "Paris Metro.pdf" with semantic score 4.9/10
- **Token Optimization**: Expected 70%+ reduction in context token usage while preserving complete sentences for answer quality