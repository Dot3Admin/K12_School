# LoBo - University AI Chatbot System

## Overview
LoBo is a Korean university AI chatbot system providing intelligent assistance to students and faculty. It features a modern, mobile-first React frontend with real-time chat, document analysis, and comprehensive agent management. Built as a full-stack TypeScript application, LoBo aims to provide seamless multilingual support and advanced document handling for an enhanced educational experience, improving academic interaction and information accessibility. The system also includes advanced character orchestration for dynamic multi-agent debates, a "Canon Lock" mode for theologically strict responses, and personalized AI interactions based on user profiles.

## User Preferences
Preferred communication style: Simple, everyday language.
Performance optimization priority: Fast startup and responsive UI.

## System Architecture
### Frontend Architecture
- **Framework**: React 18 with TypeScript, Vite.
- **UI**: Radix UI components styled with Tailwind CSS for responsive, mobile-first design.
- **State Management**: TanStack Query.
- **Routing**: Wouter.
- **UI/UX Decisions**: Apple Messages-inspired UI for chat, clean flat UI for login and admin interfaces, adaptive color scheme (light/dark/system). Standardized modal headers and consistent button styling. @mentions display as styled tags and bold text. Full-page layouts for settings and user management (accessed via /group-chat/:groupChatId/settings and /group-chat/:groupChatId/members) with consistent back navigation.

### Backend Architecture
- **Runtime**: Node.js with Express.js (TypeScript, ES modules).
- **Authentication**: Replit Auth with session-based authentication.
- **File Processing**: Multer for file uploads (TXT, DOC, DOCX, PPT, PPTX).
- **API Integration**: OpenAI GPT-4o.
- **Data Flow**: OAuth user authentication, agent selection, OpenAI-powered message processing with context, AI-driven document analysis and storage, contextual response generation, real-time state synchronization via TanStack Query.
- **Core Features**:
    - **Agent System**: Category-based (School, Professor, Function, Department) with custom icons, colors, and admin management. Supports individual agent personalities, multilingual responses, and expertise-based @mention routing.
    - **Chat Interface**: Real-time messaging with history, document integration, mobile optimized. Includes message reactions, notifications, and real-time streaming responses with typing effects. Unified chat list for 1:1 and group chats.
    - **Document Processing**: AI summarization, key point extraction, full-text indexing, agent-linked contextual responses. Supports documents up to 50MB.
    - **Authentication & Authorization**: Role-based access control, secure session management.
    - **Master Admin System**: Centralized dashboard for system monitoring, user/agent/document/organization management, and QA logs. Includes user and agent bulk upload/replacement.
    - **Internationalization**: Full multilingual support (Korean, English, Chinese, Vietnamese, Japanese) for UI and AI responses, with intelligent language detection.
    - **Group Chat Management**: Participant change notifications, user removal, real-time updates, and leave functionality with auto-deletion.
    - **AI Response Enhancement**: Advanced conversational diversity, prevention of repetitive openings, robust handling of incomplete responses, prevention of mid-sentence truncations, and prevention of consecutive bot responses from the same agent. Chatbots provide personal experiences for major selection questions.
    - **Knowledge Boundary System**: Intelligent response routing allows agents to assess knowledge boundaries and generate natural, conversational responses when encountering topics outside their expertise or historical era. Responses use authentic character voices without artificial formatting or labels.
    - **Multi-Turn Conversation System**: Sequential orchestration with duplicate response prevention, fingerprint-based cache reconciliation, robust fallback mechanisms, and optimized UX with intelligent scroll management and thinking indicators.
    - **User Profile System**: Comprehensive profile management with nickname, age, gender, country, religion, and occupation fields, enabling personalized AI responses. User profile data is automatically passed to OpenAI API for culturally-aware and context-appropriate AI interactions with enhanced personalization:
        - **Age-based trends**: Generational references (Z세대: 숏폼/게임, MZ세대: 워라밸/투자, 밀레니얼: 커리어/자산, X세대: 실용주의, 베이비붐: 전통가치)
        - **Gender-based values**: Tailored approach considering social experiences and perspectives (실용적 vs 공감적 소통, 성취 vs 관계 중심)
        - **Occupation-based context**: Industry-specific terminology, work environment awareness, relatable professional scenarios
        - **Cultural perspectives**: Different historical/political viewpoints by country (e.g., Toyotomi Hideyoshi: Korean=침략자, Japanese=통일 영웅)
    - **Advanced Character Differentiation & Debate Enhancement**: Incorporates interaction probabilities, mandatory cross-character mentions, prohibition of repetitive patterns, and a writing style library for historical and fictional personas. Includes logic structure diversity, a strong opposition system, character-specific sentence length and emotion intensity, and role position enforcement with meta performance expressions for immersive engagement.
    - **Two-Stage Anchor System**: Revolutionary character orchestration for debate flow, using a Quick Anchor for rapid first responses, followed by Main Anchors for substantive arguments, and Deep Analysis characters for in-depth perspectives. Features variable group splitting and hybrid parallel processing for immediate streaming of responses.
    - **Canon Lock Mode**: A strict biblical character adherence mode for theological discussions, ensuring agent responses are rooted in biblical canon (개역개정) with a structured output format including doctrine comparison, biblical citations, application, and limitations disclosure.
    - **AI Character Recommendation System**: Multi-language AI character recommendation (Korean, English, Japanese) with persistent preferences, localStorage storage, and 3D matrix-based diversity (Era/Reality × Perspective/Stance × Role/Position). Features guaranteed 6-character recommendations using gpt-4o-mini model with Structured Output for reliable JSON parsing. Includes exclusion logic for preventing duplicate recommendations across history and current chat participants, "More Characters" functionality, and V button for same-category character variations.
        - **Ordinary Person Characters (Oct 2025)**: Revolutionary addition of realistic modern individuals to recommendation system. Instead of 6 famous characters, system now recommends 5 famous + 1 ordinary person with topic-connected lived experience. Ordinary characters provide relatable perspectives through personal stories rather than expert advice. Features:
            - `generateGenericCharacter()`: Creates topic-connected modern individuals with age, occupation, personal experiences using LLM
            - Experience/emotion-focused dialogue style: Avoids didactic tone, emphasizes life stories and authentic feelings
            - V-button regeneration: Detects "일반인" category/tags and generates 6 new ordinary variations maintaining topic connection
            - Conversation prompts discourage expert advice, encourage expressions like "나는 이렇게 느꼈어요", "제 경험으로는"
            - Character type detection expanded to include 'ordinary_person' alongside fictional/historical/scholar/business types
    - **Descriptive Persona Architecture (Oct 2025)**: Revolutionary transformation from command-based to descriptive persona system to preserve character authenticity and prevent role dilution. Core components:
        - **Priority Hierarchy**: character_thinking > tone_relationship > tone_intensity - ensures character cognition stays primary
        - **Prohibited Phrases System** (`prohibitedPhrases.ts`): Filters AI clichés ("흥미로운 관점이네요", "좋은 의견이에요") and character-specific outlawed phrases
        - **Character Persona Builder** (`characterPersonaBuilder.ts`): Constructs descriptive tone personas from relationship context and intensity
        - **Tone Audit Logger** (`toneAuditLogger.ts`): Tracks before/after prompts in `tone_application_logs` table for debugging
        - **Database Migration**: All 12 relationship types (assistant, companion, mentor, debater, tutor, canon_lock, collaborator, expert, inspirer, interviewer, native_speaker, pm) migrated from command format ("First, acknowledge...") to descriptive format ("당신은 사용자의 조력자입니다...")
        - **Design Principle**: Tone instructions are now character descriptions, not action commands - preserves unique cognitive flow per character (Harry Potter vs Yi Sun-sin produce distinct response patterns)
    - **Dynamic Dialogue Template v3 (Oct 2025)**: Advanced conversational rhythm and emotional connectivity system for multi-character debates, especially Canon Lock mode biblical conversations. Core components:
        - **Emotion Connector Pool**: 8 natural Korean expressions (그 말씀을 듣고 보니, 형제님께서 말씀하신 대로, etc.) used with 60% probability for organic flow without forced repetition
        - **Metaphorical Tone Profiles**: Character-specific writing styles expressed through biblical/literary metaphors instead of numerical patterns (e.g., "씨앗 비유처럼 짧고 함축적으로", "율법 조항 인용처럼 구체적이고 길게")
        - **Rhythm Differentiation**: Unequal sentence patterns (짧음/중간/긺) assigned per character archetype to create natural conversational variety
        - **Collective Awareness Phrases**: Group dialogue expressions like "모두가 말씀하신 대로...", "우리가 함께 나눈..." for cohesive multi-character interactions
        - **Jesus Resonance Closure**: Special finale style for Jesus character - "공명(resonance)" not "요약(summary)" - reflecting on brothers' words with lingering spiritual insight
        - **Implementation**: `characterToneProfile.ts` generates profiles, `agentOrchestrator.ts` assembles prompts, all "요약" tokens eliminated from LLM-facing text to ensure resonance-only closure

### Scenario-Based Turn Management System
Advanced dynamic character state tracking that enhances multi-agent conversations by combining static relationship data with evolving scenario context.

**Core Architecture:**
- **Static Layer**: Relationship matrices define initial character relationships (호칭, tone, dynamics)
- **Dynamic Layer**: Scenario summaries capture ongoing emotional states and relationship changes
- **Integration**: Both layers merge in AI prompts for character consistency with natural evolution

**Automatic Summarization Pipeline:**
1. **Trigger**: Activated when conversation exceeds 4000 tokens (via `checkAndTrimThread` in message processing)
2. **Extraction**: Uses OpenAI JSON mode to generate structured summaries containing:
   - Story progression summary
   - Character emotional states (e.g., "분노", "슬픔", "기쁨")
   - Relationship changes (e.g., "예수님과의 관계가 더 가까워짐")
   - Turn count and timestamp
3. **Storage**: Persists to `scenario_summaries` table with automatic retention (max 3 summaries per chat)
4. **Cleanup**: Old summaries auto-deleted using `deleteOldScenarioSummaries`

**Prompt Integration:**
- `createFullScenarioPrompt` fetches latest summary via `getLatestScenarioSummary`
- Appends scenario context section with:
  - Story summary for continuity
  - Character emotional states for tone matching
  - Relationship changes for interaction dynamics
- AI generates responses reflecting both static relationships and dynamic states

**Implementation Files:**
- `shared/schema.ts`: ScenarioSummary type and database schema
- `server/threadManager.ts`: `generateStructuredSummary`, `summarizeThread` 
- `server/storage.ts`: CRUD operations (`saveScenarioSummary`, `getLatestScenarioSummary`, `deleteOldScenarioSummaries`)
- `server/agentOrchestrator.ts`: Prompt integration in `createFullScenarioPrompt`
- `server/routes.ts`: Auto-trigger in message processing flow

**Benefits:**
- Maintains character consistency across long conversations
- Enables natural character development and relationship evolution
- Reduces token usage while preserving narrative context
- Seamlessly integrates with existing turn-based orchestration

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