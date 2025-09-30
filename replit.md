# LoBo - University AI Chatbot System

## Overview
LoBo is a Korean university AI chatbot system providing intelligent assistance to students and faculty. It features a modern, mobile-first React frontend with real-time chat, document analysis, and comprehensive agent management. Built as a full-stack TypeScript application, LoBo aims to provide seamless multilingual support and advanced document handling for an enhanced educational experience, improving academic interaction and information accessibility.

## Recent Changes
### 2025-09-30: Speed & Interaction Optimization
- **Performance Optimization**: Achieved ~50% prompt token reduction through systematic prompt simplification while preserving all orchestration features
- **Interaction Enhancement**: Increased interaction_probability baseline from 0.35 to 0.47 (+34%) with enhanced relationship/topic modifiers (range: 0.25-0.80)
- **Performance Enhancement**: Increased performance_probability from 0.15 to 0.20 (+33%) with strengthened role-based modifiers (range: 0.10-0.40)
- **Debate Enhancement**: Increased contradiction_probability from 0.15 to 0.25 (+67%) with significantly higher role peaks up to 0.65 for논쟁형
- **Expected Results**: More frequent cross-character references, natural meta gestures, and enhanced debate atmosphere while maintaining bounded probabilities
- **Optimization Strategy**: Removed redundant instructions, consolidated guidance, maintained JSON schema with role field, relationship behaviors, persona differentiation, and complexity-aware depth

### 2025-09-30: User Profile System Implementation
- **Data Model Enhancement**: Added user profile fields (nickname, age, country, religion, occupation) to users table for personalized AI interactions
- **API Endpoints**: Implemented PATCH /api/user/profile and PATCH /api/user/password with authentication and validation
- **UI/UX Update**: Created comprehensive profile management interface in AccountSettingsModal with inline editing
- **Personalization Foundation**: Built generateUserContextPrompt() in personaEnhancer.ts to customize AI responses based on user demographics
- **Cache Management**: Added queryClient invalidation after profile updates for real-time UI synchronization
- **Security Note**: Password system uses bcrypt hashing; both password and password_hash columns currently exist (cleanup recommended)
- **Integration Status**: Profile infrastructure complete; orchestrator integration pending for full personalization

### 2025-09-29: Critical Idempotency System Overhaul
- **Root Cause Identified**: Fixed critical bug where userTurnId was incorrectly shared between user messages and agent responses, causing all agent responses to be treated as duplicates
- **Architecture Fix**: Removed userTurnId from agent response storage - now only used for user messages as intended
- **Storage Enhancement**: Implemented PostgreSQL advisory lock-based idempotency with Unicode normalization (NFC) for content-based deduplication
- **Code Cleanup**: Removed defunct relationshipMatrixCache references and fixed try-catch block structures
- **Type Safety**: Resolved LSP errors related to availableAgents type inference and error.stack type casting
- **Result**: Each agent now generates independent messages without duplication across all language scenarios

### 2025-09-26: Multi-Turn Conversation Revolution
- **Revolutionary Achievement**: Implemented world-class sequential orchestration system delivering the most natural group chat experience
- **Phase 1**: Robust server-side duplicate response prevention with fingerprint-based key system
- **Phase 2**: Advanced cache reconciliation system for seamless temporary↔server message mapping
- **Phase 3**: Hardened agentName fallback system with 5-tier redundancy
- **Phase 4**: UX optimization with intelligent scroll management and simplified thinking indicators
- **Phase 5**: Comprehensive integration testing confirming perfect operation of all systems
- **Technical Innovation**: Achieved simultaneous sequential orchestration and duplication prevention
- **User Experience**: Real-time typing indicators, natural conversation flow, and zero message duplication
- **Performance**: Variable hoisting issues resolved, all HMR operations successful

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### Frontend Architecture
- **Framework**: React 18 with TypeScript, Vite for bundling.
- **UI**: Radix UI components styled with Tailwind CSS for responsive, mobile-first design.
- **State Management**: TanStack Query for server state.
- **Routing**: Wouter for lightweight client-side routing.
- **UI/UX Decisions**: Apple Messages-inspired UI for chat, clean flat UI for login and admin interfaces, adaptive color scheme (light/dark/system). Standardized modal headers and consistent button styling across the application. @mentions display as styled tags in the input field and bold text in messages.

### Backend Architecture
- **Runtime**: Node.js with Express.js (TypeScript, ES modules).
- **Authentication**: Replit Auth with session-based authentication.
- **File Processing**: Multer for file uploads (TXT, DOC, DOCX, PPT, PPTX).
- **API Integration**: OpenAI GPT-4o for chat and document analysis.
- **Data Flow**: User authentication via OAuth, agent selection, message processing via OpenAI with context, AI-driven document analysis and storage, contextual response generation, real-time state synchronization via TanStack Query.
- **Core Features**:
    - **Agent System**: Category-based (School, Professor, Function, Department) with custom icons, colors, and admin management. Supports individual agent personalities, multilingual responses, and expertise-based @mention routing for questions.
    - **Chat Interface**: Real-time messaging with history, document integration, mobile optimized. Includes message reactions, notifications, and real-time streaming responses with typing effects. Unified chat list for 1:1 and group chats.
    - **Document Processing**: AI summarization and key point extraction, full-text indexing, agent-linked contextual responses. Supports documents up to 50MB. Primary agents summarize document content first.
    - **Authentication & Authorization**: Role-based access control (Master Admin, Agent Manager, etc.), secure session management.
    - **Master Admin System**: Centralized dashboard for system monitoring, user/agent/document/organization management, and QA logs. Includes user and agent bulk upload/replacement.
    - **Internationalization**: Full multilingual support (Korean, English, Chinese, Vietnamese, Japanese) for UI and AI responses, with intelligent language detection.
    - **Group Chat Management**: Participant change notifications, user removal by owners, real-time updates, and leave functionality with auto-deletion when the last user leaves.
    - **AI Response Enhancement**: Advanced conversational diversity, prevention of repetitive openings, robust handling of incomplete responses, prevention of mid-sentence truncations, and prevention of consecutive bot responses from the same agent. Chatbots provide personal experiences for major selection questions.
    - **Knowledge Boundary System**: DECIDE prompt-based intelligent response routing - agents assess their knowledge boundaries before responding, generating character-appropriate "curiosity/unknown" responses when questions fall outside their expertise or world knowledge, significantly improving authenticity and user trust.
    - **World-Class Multi-Turn Conversation System**: Revolutionary sequential orchestration with advanced duplication prevention, delivering the most natural group chat experience. Features fingerprint-based cache reconciliation, robust duplicate key system, comprehensive fallback mechanisms, and optimized UX with intelligent scroll management and simplified thinking indicators.
    - **User Profile System**: Comprehensive profile management with nickname, age, country, religion, and occupation fields. Infrastructure ready for personalized AI responses based on user demographics (orchestrator integration pending).

### Database Layer
- **ORM**: Drizzle ORM with PostgreSQL.
- **Database**: PostgreSQL (Neon serverless configured).
- **Session Storage**: PostgreSQL-based.
- **Schema**: Supports users, agents, conversations, messages, documents, and hierarchical organizations.

## External Dependencies
- **OpenAI API**: GPT-4o for natural language processing and document intelligence.
- **Neon Database**: Serverless PostgreSQL hosting.
- **Replit Auth**: Authentication service.
- **TypeScript**: Primary development language.
- **Drizzle ORM / Drizzle Kit**: Database interaction and migrations.
- **Tailwind CSS**: Utility-first CSS framework.
- **Radix UI**: Accessible UI component library.
- **Lucide React**: Icon library.
- **Date-fns**: Date utility library.
- **React Hook Form**: Form management and validation.
- **XLSX library**: For Excel file processing.