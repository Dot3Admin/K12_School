"""
Text Analyzer
OpenAI Text API를 사용한 텍스트 심층 분석
- 엔티티 추출 (조직, 사람, 장소, 개념)
- 관계 추론 (엔티티 간의 관계)
- 요약 생성
- 구조 추론 (논리적 흐름, 계층구조)
- 핵심 단어/개념 추출
"""

import json
import logging
from typing import Dict, List, Optional
from dataclasses import dataclass

logger = logging.getLogger(__name__)

try:
    from openai import OpenAI
    OPENAI_AVAILABLE = True
except ImportError:
    OPENAI_AVAILABLE = False
    logger.error("openai package not available")


@dataclass
class Entity:
    """엔티티 정보"""
    name: str
    type: str  # person, organization, location, concept, event, product
    description: str = ""
    aliases: List[str] = None
    confidence: float = 0.7


@dataclass
class Relation:
    """관계 정보"""
    source: str
    target: str
    relation_type: str  # related_to, is_part_of, causes, created_by 등
    description: str = ""
    confidence: float = 0.7


class TextAnalyzer:
    """Text API를 사용한 텍스트 분석"""
    
    def __init__(self, api_key: str, model: str = "gpt-4o-mini", temperature: float = 0.3):
        """
        Text Analyzer 초기화
        
        Args:
            api_key: OpenAI API 키
            model: 사용할 모델 (기본값: gpt-4o-mini는 비용 절감)
            temperature: 응답 창의성
        """
        if not OPENAI_AVAILABLE:
            raise RuntimeError("openai package not installed")
        
        self.client = OpenAI(api_key=api_key)
        self.model = model
        self.temperature = temperature
        self.api_calls = 0
        
        logger.info(f"Text Analyzer initialized with model: {model}")
    
    def analyze(
        self,
        intermediate_data: Dict,
        document_type: str = "general",
        max_context_length: int = 50000
    ) -> Dict:
        """
        텍스트 데이터 분석
        
        Args:
            intermediate_data: 로컬 처리 결과
            document_type: 문서 유형 (general, textbook, manual, etc.)
            max_context_length: 최대 컨텍스트 길이
        
        Returns:
            {
                'entities': [Entity],
                'relations': [Relation],
                'summary': str,
                'keywords': [str],
                'structure': {...},
                'document_type': str,
                'api_calls': int,
                'cost': float
            }
        """
        logger.info(f"Starting text analysis for document type: {document_type}")
        
        result = {
            'entities': [],
            'relations': [],
            'summary': '',
            'keywords': [],
            'structure': {},
            'document_type': document_type,
            'api_calls': 0,
            'cost': 0.0
        }
        
        try:
            # 텍스트 준비 (길이 제한)
            text = intermediate_data.get('text', '')
            
            if len(text) > max_context_length:
                logger.info(f"Text truncated from {len(text)} to {max_context_length}")
                text = text[:max_context_length]
            
            if not text.strip():
                logger.warning("Empty text for analysis")
                return result
            
            # Step 1: 엔티티 추출
            entities = self._extract_entities(text, document_type)
            result['entities'] = entities
            result['api_calls'] += 1
            result['cost'] += 0.003  # gpt-4o-mini 비용
            
            # Step 2: 관계 추론
            if entities:
                relations = self._extract_relations(text, entities, document_type)
                result['relations'] = relations
                result['api_calls'] += 1
                result['cost'] += 0.003
            
            # Step 3: 요약 생성
            summary = self._generate_summary(text, document_type)
            result['summary'] = summary
            result['api_calls'] += 1
            result['cost'] += 0.003
            
            # Step 4: 핵심 단어/개념
            keywords = self._extract_keywords(text, document_type)
            result['keywords'] = keywords
            result['api_calls'] += 1
            result['cost'] += 0.003
            
            # Step 5: 구조 추론 (문서 유형에 따라)
            structure = self._infer_structure(text, document_type)
            result['structure'] = structure
            
            logger.info(f"Text analysis complete: {len(result['entities'])} entities, {len(result['relations'])} relations")
            self.api_calls = result['api_calls']
            
        except Exception as e:
            logger.error(f"Text analysis failed: {e}")
            result['error'] = str(e)
        
        return result
    
    def _extract_entities(self, text: str, document_type: str) -> List[Dict]:
        """
        엔티티 추출
        """
        logger.info("Extracting entities")
        
        prompt = f"""분석할 문서 유형: {document_type}

다음 텍스트에서 주요 엔티티를 추출해주세요:

{text[:5000]}  # 길이 제한

다음 카테고리의 엔티티를 찾으세요:
1. Person (사람): 인물명
2. Organization (조직): 회사, 기관, 그룹
3. Location (장소): 지역, 건물, 지리적 위치
4. Concept (개념): 중요한 아이디어, 이론
5. Event (사건): 중요한 이벤트
6. Product (상품): 제품, 서비스

응답 형식 (JSON):
{{
  "entities": [
    {{
      "name": "엔티티 이름",
      "type": "카테고리",
      "description": "간단한 설명",
      "confidence": 0.9
    }}
  ]
}}

엔티티를 최대 20개까지만 추출하고, 신뢰도(0-1)를 포함해주세요.
가장 중요한 엔티티부터 나열하세요."""
        
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                temperature=self.temperature,
                max_tokens=1000,
                response_format={"type": "json_object"}  # JSON 모드
            )
            
            response_text = response.choices[0].message.content
            data = json.loads(response_text)
            
            # Entity 객체 생성
            entities = []
            for entity_data in data.get('entities', []):
                entity = {
                    'name': entity_data.get('name'),
                    'type': entity_data.get('type'),
                    'description': entity_data.get('description', ''),
                    'confidence': entity_data.get('confidence', 0.7)
                }
                entities.append(entity)
            
            logger.info(f"Extracted {len(entities)} entities")
            return entities
            
        except Exception as e:
            logger.error(f"Entity extraction failed: {e}")
            return []
    
    def _extract_relations(self, text: str, entities: List[Dict], document_type: str) -> List[Dict]:
        """
        엔티티 간의 관계 추론
        """
        logger.info("Extracting relations")
        
        entity_names = [e['name'] for e in entities[:10]]  # 상위 10개만
        
        prompt = f"""분석할 문서 유형: {document_type}

다음 엔티티들 간의 관계를 찾아주세요:
{', '.join(entity_names)}

원본 텍스트:
{text[:5000]}

엔티티 간의 관계를 다음 유형으로 분류해주세요:
- related_to: 관련 있음
- is_part_of: 부분 관계
- causes: 원인 관계
- created_by: 생성 관계
- works_for: 근무 관계
- located_in: 위치 관계
- owns: 소유 관계
- other: 기타

응답 형식 (JSON):
{{
  "relations": [
    {{
      "source": "출발 엔티티",
      "target": "대상 엔티티",
      "type": "관계 유형",
      "description": "관계 설명",
      "confidence": 0.8
    }}
  ]
}}

최대 15개 관계를 추출해주세요."""
        
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                temperature=self.temperature,
                max_tokens=1000,
                response_format={"type": "json_object"}
            )
            
            response_text = response.choices[0].message.content
            data = json.loads(response_text)
            
            relations = []
            for rel_data in data.get('relations', []):
                relation = {
                    'source': rel_data.get('source'),
                    'target': rel_data.get('target'),
                    'type': rel_data.get('type'),
                    'description': rel_data.get('description', ''),
                    'confidence': rel_data.get('confidence', 0.7)
                }
                relations.append(relation)
            
            logger.info(f"Extracted {len(relations)} relations")
            return relations
            
        except Exception as e:
            logger.error(f"Relation extraction failed: {e}")
            return []
    
    def _generate_summary(self, text: str, document_type: str) -> str:
        """
        요약 생성
        """
        logger.info("Generating summary")
        
        # 문서 유형별 요약 지침
        summary_instructions = {
            'textbook': '교육적 핵심 내용을 중심으로',
            'manual': '사용 방법과 주요 단계를 중심으로',
            'research': '연구 결과와 결론을 중심으로',
            'general': '주요 내용과 핵심 포인트를 중심으로'
        }
        
        instruction = summary_instructions.get(document_type, '주요 내용을 중심으로')
        
        prompt = f"""다음 텍스트를 요약해주세요. {instruction}

텍스트:
{text[:5000]}

요구사항:
- 200-300단어의 간결한 요약
- 3-5개 핵심 포인트 포함
- 명확한 구조 (도입-본론-결론)
- 원문의 의미 정확히 전달

응답 형식:
{{
  "summary": "전체 요약",
  "key_points": ["포인트1", "포인트2", "포인트3"],
  "main_theme": "주제"
}}"""
        
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                temperature=self.temperature,
                max_tokens=500,
                response_format={"type": "json_object"}
            )
            
            response_text = response.choices[0].message.content
            data = json.loads(response_text)
            
            return data.get('summary', '')
            
        except Exception as e:
            logger.error(f"Summary generation failed: {e}")
            return ""
    
    def _extract_keywords(self, text: str, document_type: str) -> List[str]:
        """
        핵심 단어/개념 추출
        """
        logger.info("Extracting keywords")
        
        prompt = f"""문서 유형: {document_type}

다음 텍스트에서 핵심 단어와 개념을 추출해주세요:

{text[:3000]}

요구사항:
- 15-25개의 핵심 단어/개념
- 중요도 순서로 정렬
- 한 단어 또는 간단한 구문 (최대 3단어)
- 문서의 핵심 내용을 대표하는 것들

응답 형식:
{{
  "keywords": ["키워드1", "키워드2", ...]
}}"""
        
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                temperature=self.temperature,
                max_tokens=300,
                response_format={"type": "json_object"}
            )
            
            response_text = response.choices[0].message.content
            data = json.loads(response_text)
            
            keywords = data.get('keywords', [])
            logger.info(f"Extracted {len(keywords)} keywords")
            
            return keywords
            
        except Exception as e:
            logger.error(f"Keyword extraction failed: {e}")
            return []
    
    def _infer_structure(self, text: str, document_type: str) -> Dict:
        """
        문서 구조 추론
        """
        logger.info("Inferring document structure")
        
        prompt = f"""문서 유형: {document_type}

다음 텍스트의 논리적 구조를 분석해주세요:

{text[:3000]}

구조 분석:
1. 주요 섹션/절 (있으면)
2. 논리적 흐름
3. 계층구조 (있으면)
4. 문서의 목적과 흐름

응답 형식:
{{
  "structure_type": "linear|hierarchical|circular|other",
  "sections": ["섹션1", "섹션2", ...],
  "hierarchy": {{"상위": ["하위1", "하위2"]}},
  "flow": "논리적 흐름 설명"
}}"""
        
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                temperature=self.temperature,
                max_tokens=500,
                response_format={"type": "json_object"}
            )
            
            response_text = response.choices[0].message.content
            structure = json.loads(response_text)
            
            return structure
            
        except Exception as e:
            logger.error(f"Structure inference failed: {e}")
            return {'structure_type': 'unknown', 'error': str(e)}
