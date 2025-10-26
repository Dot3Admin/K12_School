# LoBo - University AI Chatbot System

## Overview
LoBo is a Korean university AI chatbot system providing intelligent assistance to students and faculty. It features a modern, mobile-first React frontend with real-time chat, document analysis, and comprehensive agent management. Built as a full-stack TypeScript application, LoBo aims to provide seamless multilingual support and advanced document handling for an enhanced educational experience, improving academic interaction and information accessibility. The system also includes advanced character orchestration for dynamic multi-agent debates, a "Canon Lock" mode for theologically strict responses, and personalized AI interactions based on user profiles.

## Recent Changes
- **2025-10-26**: **Image Layout Editor Aspect Ratio Fix**: Fixed critical aspect ratio mismatch in ImageLayoutEditor to match actual card proportions. Editor now uses fixed grid cell dimensions (90×70px based on mobile viewport 390px) matching CardHome's CSS Grid layout. Correctly displays card crop area as 1.29:1 ratio (slightly wider than tall) instead of incorrect 3.99:1 or 1:1 ratios. Transform persistence ({x, y, scale}) fully functional with accurate preview.
- **2025-10-25**: **Mobile "Create as Card" Support**: Implemented full mobile support for creating chat rooms directly as cards. Uses URL query parameters (`fromCardEditor=true`) to enable "새 카드로 만들기" button in mobile mode. After chat creation, returns to CardLayoutEditor with pending chat info via URL params (`pendingChatId`, `pendingChatTitle`), auto-opens card dialog with duplicate name handling. Works seamlessly in both desktop (prop-based) and mobile (URL-based) modes.
- **2025-10-25**: **Vite Configuration Fix**: Added critical server settings to `vite.config.ts` for Replit environment compatibility: `host: "0.0.0.0"`, `port: 5000`, `strictPort: true`, and `allowedHosts: true`. These settings ensure preview iframe loads correctly in Replit.
- **2025-10-25**: **Card Layout Editor Quick Actions**: Added "+채팅방" and "+카드" quick action buttons to card layout editor header in both mobile and desktop modes. "+채팅방" button navigates to CreateGroupChat page for new chat room creation (with `fromCardEditor=true` in mobile), while "+카드" button opens card editing dialog. Buttons positioned between "편집" title and "취소/저장/완료" buttons for easy access to common actions.
- **2025-10-25**: **Card Icon & Color System Enhancement**: Added comprehensive icon editing system with 50+ Lucide React standard icons and PNG upload capability (5MB limit, authenticated). Icon priority: customIcon (uploaded PNG) > icon (Lucide name) > default type icon. Updated color palette to 10 Windows Phone-inspired colors (PURPLE #A200FF, MAGENTA #FF0097, TEAL #00ABA9, LIME #8CBF26, BROWN #A05000, PINK #E671B8, ORANGE #F09609, BLUE #1BA1E2, RED #E51400, GREEN #339933) with custom HEX/RGB input feature accessible via button next to palette. Color priority: image > custom HEX color > palette color > default type color. Full integration across CardHome, CardLayoutEditor, and API endpoints.
- **2025-10-25**: **Windows Phone Live Tile Card System**: Implemented complete Windows Phone Live Tile aesthetic for card-based home layout with 3D flip animations, real-time message preview, and unread badge system. Features include: Segoe UI fonts with Windows Phone typography, 10px standardized spacing, flat design with clean color blocks, flip animation showing recent messages (chat cards only), unread message badges (red circular with 99+ cap), and real-time data display showing top 3 recent messages with sender names. Card backs use gradient overlays with static Tailwind opacity classes (95%/90%/85%) for performance. Backend extended to fetch recent messages alongside card data for optimized UX.
- **2025-10-25**: **Card Color Customization**: Enhanced card-based layout system with custom color selection feature. Users can choose from 8 solid colors (red, orange, yellow, green, blue, purple, pink, gray) for improved card visibility. Color field added to `card_items` database schema with Tailwind class storage. Priority logic: image > custom color > default type color (chat=blue, folder=orange, link=green). Full integration across CardHome, CardLayoutEditor, and API endpoints.
- **2025-10-24**: **Card-based Home Layout System**: Implemented comprehensive card-based navigation system with administrator layout editor. Features include customizable grid-based card layouts (1x1 to 4x4 sizes), folder organization for grouping chat rooms, shortcut cards for quick access, and drag-and-drop layout editing. Database schema includes `card_folders` and `card_layouts` tables with full CRUD API endpoints. Users navigate through an intuitive card grid interface while admins can configure layouts via `/card-layout-editor`.
- **2025-10-23**: **Test user dropdown login system**: Added user-friendly test account selection dropdown to login page, displaying 10 pre-configured test users with full profile information (name, email, age, gender, religion, occupation). Created database seeding script (`server/seed-test-users.ts`) to populate test accounts with diverse profiles for development and testing. Dropdown selection automatically logs in the chosen user.
- **2025-10-23**: **Dual-mode group chat sharing system**: Implemented independent visibility and sharing mode controls for group chats, supporting 6 combinations (shared/template × public/private/embed). Template mode allows users to create personal instances from shared configurations, with automatic duplication prevention and seamless navigation.
- **2025-10-23**: **Character recommendation quality improvement**: Implemented comprehensive character name validation system across all character generation functions (Famous, Generic, Creative) to prevent AI from recommending questions/topics as character names. Added `isValidCharacterName()` utility that checks for question marks, excessive length (>20 chars), and question patterns, ensuring only valid person names are recommended.
- **2025-10-23**: Enhanced AI prompts for character recommendation to explicitly prohibit recommending questions or topics as character names, with specific examples of what to avoid.
- **2025-10-22**: **Performance optimization for large chat rooms**: Fixed typing delay in rooms with 697+ messages by stabilizing helper functions. Moved pure functions (`formatMessageTime`, `formatTimestamp`) outside component scope and wrapped dependent functions (`isMyMessage`, `isAgentMessage`, `findAgentNameById`) with useCallback. This enables React.memo to properly skip re-rendering unchanged messages, eliminating the keystroke delay caused by 697 ReactMarkdown re-parses.
- **2025-10-22**: Fixed textarea height reset bug in both 1:1 and group chat interfaces. After sending long messages, the input field now properly collapses back to 1-line height using direct DOM manipulation via inputRef.
- **2025-10-22**: Added back button to 1:1 chat interface for all screen sizes (previously mobile-only), improving navigation consistency across the app.
- **2025-10-22**: Fixed critical conversation management bug where conversations would reappear in the list after leaving them. Solution: Implemented useRef-based flag (`isLeavingConversationRef`) to prevent race conditions during conversation exit, blocking the conversationData useQuery during leave operations.
- **2025-10-22**: Implemented HumorToneController with dual-mode system (Lite/Full) achieving 95% cost reduction while maintaining humor quality. Completed database migration for reaction_intensity and context fields.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### Frontend Architecture
- **Framework**: React 18 with TypeScript, Vite.
- **UI**: Radix UI components styled with Tailwind CSS for responsive, mobile-first design.
- **State Management**: TanStack Query.
- **Routing**: Wouter.
- **UI/UX Decisions**: Apple Messages-inspired UI for chat, clean flat UI for login and admin interfaces, adaptive color scheme, standardized modal headers, and consistent button styling. @mentions display as styled tags and bold text. Full-page layouts for settings and user management with consistent back navigation.

### Backend Architecture
- **Runtime**: Node.js with Express.js (TypeScript, ES modules).
- **Authentication**: Replit Auth with session-based authentication.
- **File Processing**: Multer for file uploads (TXT, DOC, DOCX, PPT, PPTX).
- **API Integration**: OpenAI GPT-4o.
- **Data Flow**: OAuth user authentication, agent selection, OpenAI-powered message processing with context, AI-driven document analysis and storage, contextual response generation, real-time state synchronization via TanStack Query.
- **Core Features**:
    - **Agent System**: Category-based with custom icons, colors, and admin management. Supports individual agent personalities, multilingual responses, and expertise-based @mention routing.
    - **Chat Interface**: Real-time messaging with history, document integration, mobile optimized. Includes message reactions, notifications, and real-time streaming responses with typing effects. Unified chat list for 1:1 and group chats.
    - **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses.
    - **Authentication & Authorization**: Role-based access control, secure session management.
    - **Master Admin System**: Centralized dashboard for system monitoring, user/agent/document/organization management, and QA logs, including bulk upload/replacement.
    - **Internationalization**: Full multilingual support for UI and AI responses with intelligent language detection.
    - **Group Chat Management**: Participant change notifications, user removal, real-time updates, and leave functionality with auto-deletion.
    - **AI Response Enhancement**: Advanced conversational diversity, prevention of repetitive patterns, robust handling of incomplete responses, and context-aware personal experiences.
    - **Knowledge Boundary System**: Intelligent response routing for agents to assess expertise limits and generate natural responses.
    - **Multi-Turn Conversation System**: Sequential orchestration with duplicate response prevention, fingerprint-based cache reconciliation, robust fallback mechanisms, and optimized UX.
    - **User Profile System**: Comprehensive profile management (nickname, age, gender, country, religion, occupation) enabling personalized, culturally-aware, and context-appropriate AI interactions.
    - **Advanced Character Differentiation & Debate Enhancement**: Incorporates interaction probabilities, mandatory cross-character mentions, writing style libraries for personas, logic structure diversity, strong opposition system, and role position enforcement.
    - **Two-Stage Anchor System**: Revolutionary character orchestration for debate flow using Quick Anchor, Main Anchors, and Deep Analysis characters with variable group splitting and hybrid parallel processing.
    - **Canon Lock Mode**: Strict biblical character adherence mode for theological discussions, ensuring responses are rooted in biblical canon with structured output.
    - **AI Character Recommendation System**: Multi-language AI character recommendation (Korean, English, Japanese) with persistent preferences, 3D matrix-based diversity (Era/Reality × Perspective/Stance × Role/Position), and guaranteed 6-character recommendations using gpt-4o-mini with Structured Output. Includes "Ordinary Person Characters" for relatable, experience-focused perspectives across a 4-level maturity system (Beginner, Explorer, Practitioner, Reflective).
    - **Descriptive Persona Architecture**: Transforms command-based to descriptive persona system to preserve character authenticity using priority hierarchy (character_thinking > tone_relationship > tone_intensity), a prohibited phrases system, character persona builder, and tone audit logging.
    - **Dynamic Dialogue Template v3**: Advanced conversational rhythm and emotional connectivity system for multi-character debates, using emotion connector pools, metaphorical tone profiles, rhythm differentiation, collective awareness phrases, and Jesus Resonance Closure.

### Scenario-Based Turn Management System
- **Core Architecture:** Combines static relationship matrices with dynamic scenario summaries to enhance multi-agent conversations.
- **Automatic Summarization Pipeline:** Triggers at 4000 tokens, extracts structured summaries of story progression, emotional states, and relationship changes using OpenAI JSON mode, and persists to `scenario_summaries` table.
- **Prompt Integration:** Appends scenario context (story summary, emotional states, relationship changes) to AI prompts for consistent and evolving character interactions.

### Database Layer
- **ORM**: Drizzle ORM.
- **Database**: PostgreSQL (Neon serverless).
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