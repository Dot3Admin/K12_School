"""
RAG Generator
로컬 처리 데이터를 RAG 청크로 변환

기능:
- 다양한 청킹 전략
- 메타데이터 추가 (페이지, 섹션, 엔티티, 키워드)
- 임베딩 생성 (선택)
- JSON 형식 출력
"""

import os
import hashlib
import json
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, asdict
import logging

logger = logging.getLogger(__name__)

from .chunking_strategies import ChunkingFactory


@dataclass
class RAGChunk:
    """RAG 청크 정보"""
    id: str
    text: str
    metadata: Dict[str, Any]
    embedding: Optional[List[float]] = None
    
    def to_dict(self) -> Dict:
        """딕셔너리로 변환"""
        return {
            'id': self.id,
            'text': self.text,
            'metadata': self.metadata,
            'embedding': self.embedding
        }


class RAGGenerator:
    """
    RAG 데이터 생성기
    
    입력: 로컬 처리 결과 (중간 데이터)
    출력: RAG 청크 리스트 (JSON 형식)
    """
    
    def __init__(
        self,
        chunk_size: int = 800,
        overlap: int = 100,
        chunking_method: str = 'recursive',
        include_page_number: bool = True,
        include_section: bool = True,
        include_entities: bool = True,
        include_keywords: bool = True,
        generate_embeddings: bool = False
    ):
        """
        초기화
        
        Args:
            chunk_size: 청크 크기 (문자 수)
            overlap: 청크 겹침 (문자 수)
            chunking_method: 청킹 방법 (recursive, sentence, topic, sliding_window)
            include_page_number: 페이지 번호 포함
            include_section: 섹션 정보 포함
            include_entities: 엔티티 포함
            include_keywords: 키워드 포함
            generate_embeddings: 임베딩 생성 여부
        """
        self.chunk_size = chunk_size
        self.overlap = overlap
        self.chunking_method = chunking_method
        self.include_page_number = include_page_number
        self.include_section = include_section
        self.include_entities = include_entities
        self.include_keywords = include_keywords
        self.generate_embeddings = generate_embeddings
        
        logger.info(f"RAG Generator initialized: method={chunking_method}, size={chunk_size}")
    
    def generate(
        self,
        intermediate_data: Dict,
        enriched_data: Dict = None,
        document_id: str = None
    ) -> List[Dict]:
        """
        RAG 청크 생성
        
        Args:
            intermediate_data: 로컬 처리 결과
            enriched_data: API 분석 결과 (선택)
            document_id: 문서 ID (자동 생성 시 None)
        
        Returns:
            RAG 청크 리스트
        """
        logger.info("Generating RAG chunks")
        
        if not document_id:
            document_id = self._generate_document_id(intermediate_data)
        
        # 텍스트 청킹
        text = intermediate_data.get('text', '')
        if not text:
            logger.warning("No text found in intermediate data")
            return []
        
        chunks = ChunkingFactory.chunk_text(
            text,
            self.chunk_size,
            self.overlap,
            self.chunking_method
        )
        
        logger.info(f"Created {len(chunks)} chunks from text")
        
        # RAG 청크 생성
        rag_chunks = []
        
        for chunk_idx, chunk_text in enumerate(chunks):
            # 메타데이터 구성
            metadata = self._create_metadata(
                chunk_idx,
                chunk_text,
                intermediate_data,
                enriched_data or {}
            )
            
            # 임베딩 생성 (선택)
            embedding = None
            if self.generate_embeddings:
                embedding = self._generate_embedding(chunk_text)
            
            # RAG 청크 객체
            chunk_id = f"{document_id}_chunk_{chunk_idx:04d}"
            
            rag_chunk = RAGChunk(
                id=chunk_id,
                text=chunk_text,
                metadata=metadata,
                embedding=embedding
            )
            
            rag_chunks.append(rag_chunk.to_dict())
        
        logger.info(f"Generated {len(rag_chunks)} RAG chunks")
        
        return rag_chunks
    
    def _create_metadata(
        self,
        chunk_idx: int,
        chunk_text: str,
        intermediate_data: Dict,
        enriched_data: Dict
    ) -> Dict[str, Any]:
        """메타데이터 생성"""
        metadata = {
            'chunk_index': chunk_idx,
            'chunk_length': len(chunk_text),
            'source': intermediate_data.get('metadata', {}).get('file_name', 'unknown')
        }
        
        # 페이지 번호
        if self.include_page_number:
            page_num = self._estimate_page_number(chunk_idx, intermediate_data)
            if page_num:
                metadata['page'] = page_num
        
        # 섹션 정보
        if self.include_section:
            section = self._extract_section(chunk_text, intermediate_data)
            if section:
                metadata['section'] = section
        
        # 엔티티
        if self.include_entities and enriched_data.get('text_analysis'):
            entities = self._extract_entities_for_chunk(
                chunk_text,
                enriched_data.get('text_analysis', {})
            )
            if entities:
                metadata['entities'] = entities
        
        # 키워드
        if self.include_keywords:
            keywords = self._extract_keywords_for_chunk(chunk_text)
            if keywords:
                metadata['keywords'] = keywords
        
        # 기타 메타데이터
        metadata['type'] = self._detect_chunk_type(chunk_text)
        metadata['language'] = self._detect_language(chunk_text)
        
        return metadata
    
    def _generate_document_id(self, intermediate_data: Dict) -> str:
        """문서 ID 생성"""
        source_file = intermediate_data.get('metadata', {}).get('file_name', 'unknown')
        hash_obj = hashlib.md5(source_file.encode())
        return f"doc_{hash_obj.hexdigest()[:8]}"
    
    def _estimate_page_number(self, chunk_idx: int, intermediate_data: Dict) -> Optional[int]:
        """청크 인덱스에서 페이지 번호 추정"""
        total_pages = intermediate_data.get('metadata', {}).get('total_pages')
        if not total_pages:
            return None
        
        total_chunks_estimate = len(intermediate_data.get('text', '')) // self.chunk_size
        if total_chunks_estimate == 0:
            return None
        
        page_num = int((chunk_idx / total_chunks_estimate) * total_pages) + 1
        return min(page_num, total_pages)
    
    def _extract_section(self, chunk_text: str, intermediate_data: Dict) -> Optional[str]:
        """청크의 섹션 추출"""
        # 마크다운 제목 감지
        import re
        
        match = re.search(r'^(#{1,6})\s+(.+)$', chunk_text, re.MULTILINE)
        if match:
            return match.group(2)
        
        # 첫 줄이 제목처럼 보이는지 확인
        first_line = chunk_text.split('\n')[0]
        if len(first_line) < 100 and first_line.isupper():
            return first_line
        
        return None
    
    def _extract_entities_for_chunk(self, chunk_text: str, text_analysis: Dict) -> List[str]:
        """청크에 포함된 엔티티 추출"""
        entities = []
        all_entities = text_analysis.get('entities', [])
        
        for entity in all_entities:
            entity_name = entity.get('name', '')
            if entity_name.lower() in chunk_text.lower():
                entities.append(entity_name)
        
        return entities[:5]  # 상위 5개
    
    def _extract_keywords_for_chunk(self, chunk_text: str) -> List[str]:
        """청크에서 키워드 추출"""
        import re
        
        keywords = []
        
        # 명사 후보 추출 (간단한 방식)
        # 영문: 대문자로 시작하는 단어
        english_nouns = re.findall(r'\b[A-Z][a-z]+\b', chunk_text)
        keywords.extend(english_nouns[:3])
        
        # 기술 용어 (대문자 연속)
        tech_terms = re.findall(r'\b[A-Z]{2,}\b', chunk_text)
        keywords.extend(tech_terms[:2])
        
        return list(set(keywords))[:5]  # 중복 제거 및 상위 5개
    
    def _detect_chunk_type(self, chunk_text: str) -> str:
        """청크 타입 감지"""
        text_lower = chunk_text.lower()
        
        if any(word in text_lower for word in ['table', '표', 'chart', 'graph']):
            return 'table'
        elif any(word in text_lower for word in ['figure', '그림', 'image', '이미지']):
            return 'image'
        elif any(word in text_lower for word in ['code', '코드', 'example', '예제']):
            return 'code'
        elif any(word in text_lower for word in ['formula', '수식', 'equation', '방정식']):
            return 'formula'
        else:
            return 'text'
    
    def _detect_language(self, chunk_text: str) -> str:
        """텍스트 언어 감지"""
        # 한글 감지
        if re.search(r'[\uac00-\ud7af]', chunk_text):
            return 'ko'
        
        # 중문 감지
        if re.search(r'[\u4e00-\u9fff]', chunk_text):
            return 'zh'
        
        # 일문 감지
        if re.search(r'[\u3040-\u309f\u30a0-\u30ff]', chunk_text):
            return 'ja'
        
        # 기본값: 영문
        return 'en'
    
    def _generate_embedding(self, text: str) -> Optional[List[float]]:
        """
        텍스트 임베딩 생성 (OpenAI API 사용)
        """
        try:
            from openai import OpenAI
            import os
            
            api_key = os.getenv('OPENAI_API_KEY')
            if not api_key:
                logger.warning("OPENAI_API_KEY not set, skipping embedding")
                return None
            
            client = OpenAI(api_key=api_key)
            
            # 텍스트 길이 제한 (최대 8191 토큰)
            text_limited = text[:3000]
            
            response = client.embeddings.create(
                model="text-embedding-3-small",
                input=text_limited
            )
            
            embedding = response.data[0].embedding
            logger.debug(f"Generated embedding: {len(embedding)} dimensions")
            
            return embedding
            
        except Exception as e:
            logger.warning(f"Failed to generate embedding: {e}")
            return None


class BatchRAGGenerator:
    """배치 RAG 생성 (여러 문서)"""
    
    def __init__(self, **kwargs):
        self.generator = RAGGenerator(**kwargs)
    
    def generate_batch(
        self,
        documents: List[Dict],
        document_ids: List[str] = None
    ) -> List[Dict]:
        """
        여러 문서에 대해 RAG 생성
        
        Args:
            documents: 문서 리스트 (각각 intermediate_data 형식)
            document_ids: 문서 ID 리스트
        
        Returns:
            모든 RAG 청크 리스트
        """
        all_chunks = []
        
        for idx, doc in enumerate(documents):
            doc_id = document_ids[idx] if document_ids else None
            
            chunks = self.generator.generate(doc, document_id=doc_id)
            all_chunks.extend(chunks)
        
        logger.info(f"Generated total {len(all_chunks)} chunks from {len(documents)} documents")
        
        return all_chunks
