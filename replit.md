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

## Recent Changes (August 21, 2025)
- **Unified Chat List**: Integrated 1:1 conversations and group chats into a single list sorted by recent activity. Removed separate sections and combined all chat rooms under unified "대화방" title for improved user experience and intuitive navigation.
- **Improved Time Display**: Fixed time formatting in chat list to show accurate times instead of confusing relative times. Now displays: today's messages as "오후 6:05", yesterday as "어제", this week as weekday names, and older messages as "1/15" format.
- **Persona Permission Fix**: Fixed agent persona update permissions issue where `agent_admin` role users couldn't save persona modifications. Updated authorization logic in `/api/agents/:id/persona`, `/api/agents/:id/basic-info`, and `/api/agents/:id/performance` endpoints to properly recognize `agent_admin` and `master_admin` roles.
- **Enhanced Bot Debate System**: Significantly improved bot-to-bot interaction system to encourage more active discussions and debates when opinions differ:
  - **Expanded disagreement detection**: Added comprehensive keyword sets for strong/moderate disagreement detection (논란, 논쟁, 비판, 이견, etc.)
  - **Increased debate probability**: When disagreements are detected, bot reaction probability increases by 2.5x (up to 85% max)
  - **Continuous debate support**: Same bot can re-enter discussion when strong disagreements exist (70% probability retention)
  - **Enhanced reaction types**: Improved 'disagree' prompts to encourage constructive debate and follow-up questions
  - **Extended discussion depth**: Considers up to 4 recent responses for context (previously 3)
- **Chatbot Response Formatting**: Fixed issue where AI responses contained unwanted markdown formatting and role labels. Implemented comprehensive formatting filters to ensure chatbots only provide clean conversational text without markdown symbols or meta-commentary.
- **Advanced Conversational Diversity System**: Implemented comprehensive anti-uniformity system for chatbot responses with dynamic response templates, natural conversation starters, and real-time similarity detection.
- **@Mention System**: Special handling for @-prefixed questions where ALL chatbots must respond at least once to the original question, then additionally have random chance to react to other bots' responses.
- **UI Consistency Fix (August 22, 2025)**: Completely resolved UI inconsistencies between 1:1 chat and group chat input field spacing. Modified ChatInterface structure to match GroupChat layout exactly, removing 120px paddingBottom and complex styling to achieve unified design across all chat interfaces.
- **Group Chat Participant Management System (August 22, 2025)**: 
  - **Participant Change Notifications**: Implemented comprehensive notification system for group chat member/bot additions and removals with system-style centered blue messages
  - **User Removal Interface**: Added UI controls for group chat owners to remove other users, with proper permission management
  - **Real-time Updates**: SSE-based real-time synchronization for immediate UI updates on participant changes
- **Chatbot Response Diversity Enhancement (August 22, 2025)**: Eliminated repetitive response openings like "구체적으로 설명드리면":
  - **Problematic Pattern Detection**: Added specific detection for repetitive phrases ("구체적으로", "상세히", "자세히" patterns)
  - **Enhanced Alternative Response Generation**: Expanded from 8 to 11 diverse response styles with completely different tones and lengths
  - **Stricter Similarity Thresholds**: Reduced similarity tolerance from 0.4 to 0.3, and main threshold from 0.2 to 0.15
  - **Improved Pattern Recognition**: Enhanced detection of repetitive starting phrases and problematic patterns with immediate rewrite triggers
- **Response Quality & Completeness Fix (August 22, 2025)**: Resolved issues with incomplete and meaningless chatbot responses:
  - **Incomplete Response Detection**: Added validation for responses shorter than 10 characters or containing undefined/null values
  - **Core Information Extraction Enhancement**: Improved algorithm to find meaningful content from original responses when rewriting fails
  - **Response Preservation Logic**: Enhanced cleanupResponse function to prevent over-aggressive content removal (warns when >50% content removed)
  - **Fallback Response System**: Implemented multi-level fallback to ensure responses always contain meaningful content rather than generic phrases like "질문에 대해 답변드리겠습니다"
- **Response Truncation Prevention (August 22, 2025)**: Eliminated mid-sentence cutoffs that made responses end abruptly:
  - **Token Limit Increase**: Raised max_tokens from 400 to 800 (1200 for document analysis) to prevent response truncation
  - **Truncation Detection**: Added pattern matching to detect responses ending with connecting words or incomplete sentences
  - **Automatic Retry System**: Implemented retry logic with additional tokens when incomplete responses are detected
  - **Completion Validation**: Enhanced post-processing to ensure all responses end with proper punctuation and complete thoughts
- **Consecutive Bot Response Prevention (August 22, 2025)**: Fixed issue where same chatbot could respond multiple times in a row:
  - **Sequential Response Blocking**: Added logic to prevent the same bot from responding immediately after its own message
  - **Enhanced Duplicate Detection**: Improved algorithm to check if the last responder is the same as current candidate bot
  - **Exception Handling**: Allows rare exceptions (10% probability) only when very strong disagreement keywords are detected
  - **Probability Reduction**: Reduced general same-bot response probability from 30% to 20% for better diversity
- **Enhanced Professional Expertise Expression (August 22, 2025)**: Improved chatbots to showcase their academic specializations more distinctly:
  - **Field-Specific Keywords Detection**: Automatically identifies each bot's expertise area (MSE, CSE, EE, 생명과학, etc.) from agent descriptions
  - **Specialized Perspective Prompts**: Each field gets tailored guidance (e.g., MSE focuses on material properties, CSE on algorithmic thinking)
  - **Academic Experience Integration**: Encourages bots to naturally mention lab experiences, projects, and field-specific knowledge
  - **Professional Differentiation**: Ensures each bot responds from their unique academic viewpoint rather than generic answers
- **Real-time Streaming Chat Responses (August 22, 2025)**: Implemented OpenAI streaming for dynamic typing effects:
  - **Streaming API Integration**: Added generateStreamingChatResponse function with real-time chunk processing
  - **Live Message Updates**: Messages appear progressively as they're generated, with visual typing cursor
  - **SSE Real-time Sync**: Server-Sent Events broadcast streaming updates to all clients instantly
  - **Enhanced User Experience**: Replaced instant message display with natural typing animation for more engaging conversations
  - **Streaming Quality Assurance**: Maintains response completion detection and similarity analysis during streaming
- **Expertise-Based @Mention Response System (August 26, 2025)**: Implemented intelligent chatbot routing for @mention questions:
  - **AI-Powered Agent Router**: Created chatbotRouter.ts with GPT-4o analysis to select most qualified expert for each question
  - **Primary-Secondary Response Structure**: Main expert provides comprehensive answer, others give 30% probability brief supportive comments (reduced from 50%)
  - **Expertise Detection**: Automatic field identification (CSE, MSE, EE, 생명과학, etc.) with keyword-based fallback routing, enhanced academic administration keyword recognition
  - **Document-First Response Format**: Primary agents now summarize document content first, then provide citation references
  - **Differentiated Response Types**: Primary agents get detailed prompts, secondary agents get minimal reaction-only prompts (1 sentence max)
  - **Confidence-Based Selection**: Router provides confidence scores and reasoning for transparency in agent selection process
  - **API Stability**: Reverted from GPT-5 to GPT-4o due to temperature and token parameter compatibility issues
- **Enhanced @Mention Visual Design (August 26, 2025)**: Improved @mention styling for better visual distinction:
  - **Input Field Enhancement**: Selected @mention agents now display as styled tags with blue background (`bg-blue-50`), border (`border-blue-200`), and blue text (`text-blue-700`) above the input field
  - **Message Display Restoration**: @mentions in chat messages reverted to simple bold text formatting for clean conversation appearance
  - **Tag Management**: Added individual remove buttons (×) for each @mention tag in input area for precise control
  - **Unified Visual Language**: Consistent blue color scheme for @mention elements across the interface
- **Fixed Major Selection Question Response System (August 26, 2025)**: Resolved issues with all major-specific chatbots responding to major selection questions:
  - **Enhanced Detection Logic**: Improved major selection question detection with additional keywords ("전공을 선택", "어떤 전공", "전공 추천")
  - **Personal Experience Emphasis**: All chatbots now share personal major experiences instead of generic advice when answering major selection questions
  - **Differentiated Response Prompts**: Created separate prompts for major selection vs general questions, emphasizing individual experiences over theoretical knowledge
  - **Increased Response Rate**: Raised response probability from 30% to 80% specifically for major selection questions to ensure comprehensive coverage
  - **Individual Experience Focus**: Each chatbot now required to mention their specific major selection reasons, personal experiences, and field-specific insights