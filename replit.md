# LoBo - University AI Chatbot System

## Overview
LoBo is a Korean university AI chatbot system designed to offer intelligent assistance to students and faculty. It features a modern, mobile-first React frontend with real-time chat, document analysis, and comprehensive agent management. Built as a full-stack TypeScript application, LoBo aims to provide seamless multilingual support and advanced document handling for an enhanced educational experience.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### Frontend Architecture
- **Framework**: React 18 with TypeScript, Vite for bundling.
- **UI**: Radix UI components styled with Tailwind CSS for responsive, mobile-first design.
- **State Management**: TanStack Query for server state.
- **Routing**: Wouter for lightweight client-side routing.
- **UI/UX Decisions**: Apple Messages-inspired UI for chat (rounded corners, gradients, touch-friendly), clean flat UI for login and admin interfaces, adaptive color scheme (light/dark/system). Standardized modal headers and consistent button styling across the application.

### Backend Architecture
- **Runtime**: Node.js with Express.js (TypeScript, ES modules).
- **Authentication**: Replit Auth with session-based authentication.
- **File Processing**: Multer for file uploads (TXT, DOC, DOCX, PPT, PPTX).
- **API Integration**: OpenAI GPT-4o for chat and document analysis.
- **Data Flow**: User authentication via OAuth, agent selection, message processing via OpenAI with context, AI-driven document analysis and storage, contextual response generation, real-time state synchronization via TanStack Query.
- **Core Features**:
    - **Agent System**: Category-based (School, Professor, Function, Department) with custom icons, colors, and admin management. Supports individual agent personalities and multilingual responses.
    - **Chat Interface**: Real-time messaging with history, document integration, mobile optimized. Includes a message reaction system (like/dislike) and a comprehensive notification system.
    - **Document Processing**: AI summarization and key point extraction, full-text indexing, agent-linked contextual responses. Supports documents up to 50MB.
    - **Authentication & Authorization**: Role-based access control (Master Admin, Agent Manager, etc.), secure session management.
    - **Master Admin System**: Centralized dashboard for system monitoring, user/agent/document/organization management, and QA logs. Includes user and agent bulk upload/replacement via Excel/CSV.
    - **Internationalization**: Full multilingual support (Korean, English, Chinese, Vietnamese, Japanese) for UI and AI responses, with intelligent language detection.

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
- **XLSX library**: For Excel file processing (import/export).

## Recent Changes (August 20, 2025)
- **Chatbot Response Formatting**: Fixed issue where AI responses contained unwanted markdown formatting and role labels. Implemented comprehensive formatting filters to ensure chatbots only provide clean conversational text without markdown symbols or meta-commentary like "RESEARCHER", "PLANNER", or "종합 의견".
- **Advanced Conversational Diversity System**: Implemented comprehensive anti-uniformity system for chatbot responses. Created dynamic response templates with varying lengths (from ultra-short to detailed), natural conversation starters, and real-time similarity detection with instant rewriting. Eliminated formal greetings, disclaimers, and structured patterns to achieve completely natural dialogue variations across all chatbots.
- **Bot-to-Bot Interaction System**: Implemented intelligent cross-bot conversation system where chatbots listen to each other's responses and react with 30% probability. Features dynamic reaction types (agree, disagree, add_info, ask_question), contextual response generation, and automatic length limiting for natural group conversations. Includes probability adjustments based on conversation context, recent bot activity, and disagreement detection.
- **@Mention System**: Special handling for @-prefixed questions where ALL chatbots must respond at least once to the original question, then additionally have 30% random chance to react to other bots' responses. This ensures comprehensive coverage for important questions while maintaining natural conversation flow.