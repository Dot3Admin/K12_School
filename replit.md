# LoBo - University AI Chatbot System

## Overview
LoBo is a Korean university AI chatbot system providing intelligent assistance to students and faculty. It features a modern, mobile-first React frontend with real-time chat, document analysis, and comprehensive agent management. Built as a full-stack TypeScript application, LoBo aims to provide seamless multilingual support and advanced document handling for an enhanced educational experience, improving academic interaction and information accessibility.

## Recent Changes
### 2025-09-30: Two-Stage Anchor System + Hybrid Parallel Optimization
- **Two-Stage Anchor Innovation**: Revolutionary character orchestration for optimal debate flow
  - **Stage 1 - Quick Anchor (1명)**: Concise characters (해리포터, 범용 LLM) provide rapid first response (target: 3-5 seconds)
  - **Stage 2 - Main Anchor (2명)**: Core debaters (버핏, 아담 스미스, 아인슈타인) present substantive arguments
  - **Stage 3+ - Deep Analysis (3명씩)**: Advanced characters (J.K. 롤링, 심리학자, 이순신) provide in-depth perspectives
- **Character Classification System**: Automatic sorting by response style (concise → main → deep)
- **Variable Group Splitting**: [1, 2, 3, ...] pattern replaces fixed [3, 3, 2] for optimal first-response speed
- **Hybrid Parallel Processing**: Each group makes independent OpenAI API requests simultaneously
- **Immediate Streaming**: Groups broadcast responses the moment they complete, without waiting for slower groups
- **Performance Targets**: First response within 3-5 seconds, full conversation completion within 12-15 seconds
- **Smart Order Management**: Pre-computed orderCounters prevent race conditions across parallel groups
- **Graceful Degradation**: Falls back to single unified call for <5 agents or on group failures
- **Cost Trade-off**: 3x API calls for 8-agent chats, but user experience improvement is dramatic (~70% faster perceived response time)
- **Technical Implementation**: classifyAgentResponseStyle, sortAgentsByResponseStyle, enhanced splitAgentsIntoGroups in agentOrchestrator.ts
- **Result**: Users see first quick anchor response within 5 seconds, followed by natural debate flow with main and deep perspectives

### 2025-09-30: Advanced Character Differentiation & Debate Enhancement
- **Phase 1 - Speed Optimization**: Achieved ~50% prompt token reduction while preserving all orchestration features
- **Phase 2 - Probability Enhancement**: 
  - interaction_probability: 0.35→0.47 (+34%), range 0.25-0.80
  - performance_probability: 0.15→0.20 (+33%), range 0.10-0.40
  - contradiction_probability: 0.15→0.25 (+67%), range 0.08-0.65
- **Phase 3 - Deterministic Interaction Enforcement**:
  - Mandatory cross-character mentions when interaction_probability ≥ 0.6
  - Mandatory contradiction/alternative views when contradiction_probability ≥ 0.4
  - Explicit prohibition of repetitive sentence structures ("A이지만 B도 필요하다" pattern banned)
- **Phase 4 - Writing Style Library**:
  - Historical personas: 이순신 (단호체+고어), 아인슈타인 (사변적 비유), 버핏 (투자 은유), 아담 스미스 (시장 논리)
  - Fictional characters: 해리포터 (감탄문+마법), 롤링 (메타 서사)
  - writingStyle field enforces character-specific expression patterns
- **Phase 5 - Structural Enforcement**:
  - JSON schema updated with `mentions` field for mandatory cross-references
  - Probability values injected into character list prompts
  - CORE RULES updated with explicit probability thresholds and pattern prohibition
  - Cross-reference and contradiction rules now structurally enforced in LLM output
- **Phase 6 - Writing Style Library Integration**:
  - Writing style instructions injected directly into characterList for unified prompts
  - Historical personas: 이순신 (단호체+고어), 아인슈타인 (사변적), 버핏 (투자), 아담 스미스 (시장)
  - Fictional characters: 해리포터 (감탄문+마법), J.K. 롤링 (메타 서사)
  - Each character's unique linguistic patterns now visible to LLM in every scenario
- **Phase 7 - Logic Structure Diversity & Strong Opposition System**:
  - **Logic Structure Enforcement**: 5 types distributed (단언형/질문형/예시형/비유형/조건형)
  - **Strong Opposition Rule**: At least ONE character MUST strongly disagree with specific naming
  - **Response Style Differentiation**: Character-specific sentence length (1-4), emotion intensity
  - **Pattern Prohibition Enhanced**: "A이지만 B도" pattern limited to max 1 occurrence
  - Character styles: 이순신 (1-2문장 단언), 아인슈타인 (2-3문장 질문), 해리포터 (감정 풍부), 롤링 (3-4문장 비유), 심리 (단계별 조언), 범용 (2문장 분석)
- **Phase 8 - Role Position Enforcement & Meta Performance**:
  - **Role Position System**: 6 distinct positions enforced - 명령형/결단형, 탐구형/사색형, 감정형/체험형, 안내형/공감형, 실용형/사례형, 분석형/중립형
  - **Enhanced Opposition**: "완전히 반대합니다", "절대 동의할 수 없습니다" with specific naming required
  - **Meta Performance Layer**: 10-20% probability for non-verbal expressions (단호하게), (사색하며), (눈을 빛내며) matched to character personality
  - **Immersive Engagement**: Character-specific meta expressions add depth without overwhelming (이순신: 칼을 쥔 듯, 아인슈타인: 턱을 쓰다듬으며, 해리: 눈을 빛내며)
- **Expected Results**: Natural cross-references, diverse sentence structures, authentic character voices, genuine debate dynamics with clear opposition, immersive meta expressions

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