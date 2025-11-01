"""
청킹 전략
- 재귀적 청킹: 의미 있는 경계에서 분할
- 문장 청킹: 문장 단위로 분할
- 의미 청킹: 토픽별 분할
- 슬라이딩 윈도우: 겹침이 있는 청킹
"""

import re
from typing import List, Dict, Tuple
import logging

logger = logging.getLogger(__name__)


class ChunkingStrategy:
    """청킹 전략 기본 클래스"""
    
    def chunk(self, text: str, chunk_size: int, overlap: int) -> List[str]:
        """
        텍스트를 청크로 분할
        
        Args:
            text: 입력 텍스트
            chunk_size: 청크 크기 (문자 수)
            overlap: 청크 겹침 (문자 수)
        
        Returns:
            청크 리스트
        """
        raise NotImplementedError


class RecursiveCharacterChunking(ChunkingStrategy):
    """
    재귀적 문자 청킹
    - 단락, 문장, 단어, 문자 순서로 분할 시도
    - 의미 있는 경계 유지
    """
    
    def __init__(self):
        # 구분자들 (우선순위 순서)
        self.separators = [
            "\n\n",      # 단락
            "\n",        # 개행
            "。",        # 한중일 문장 종료
            "！",        # 한중일 감탄
            "？",        # 한중일 의문
            ". ",        # 문장 (영문)
            "! ",        # 감탄
            "? ",        # 의문
            " ",         # 공백
            ""           # 문자
        ]
    
    def chunk(self, text: str, chunk_size: int, overlap: int) -> List[str]:
        """재귀적 청킹"""
        logger.info(f"Recursive chunking: size={chunk_size}, overlap={overlap}")
        
        good_splits = []
        separator = self.separators[-1]
        
        for _s in self.separators:
            if _s == "":
                separator = _s
                break
            if _s in text:
                separator = _s
                break
        
        # 현재 구분자로 분할
        if separator:
            splits = text.split(separator)
        else:
            splits = list(text)
        
        # 좋은 분할 결과 수집
        good_splits = [s for s in splits if s]
        
        if not good_splits:
            return self._merge_splits([], chunk_size, overlap)
        
        # 병합 필요한지 확인
        merged_text = self._merge_splits(good_splits, chunk_size, overlap)
        
        return merged_text
    
    def _merge_splits(self, splits: List[str], chunk_size: int, overlap: int) -> List[str]:
        """분할된 텍스트 병합"""
        separator = ""  # 분할자를 추가하지 않음 (이미 분할됨)
        
        good_splits = []
        for s in splits:
            if len(s) < chunk_size:
                good_splits.append(s)
            else:
                if good_splits:
                    merged_text = separator.join(good_splits)
                    if len(merged_text) > chunk_size:
                        # 재귀
                        merged = self.chunk(
                            merged_text,
                            chunk_size,
                            overlap
                        )
                        return merged
                    good_splits = []
        
        # 최종 병합
        chunks = []
        current_chunk = ""
        
        for s in good_splits:
            if len(current_chunk) + len(s) + len(separator) > chunk_size:
                if current_chunk:
                    chunks.append(current_chunk)
                current_chunk = s
            else:
                if current_chunk:
                    current_chunk += separator
                current_chunk += s
        
        if current_chunk:
            chunks.append(current_chunk)
        
        # 겹침 추가
        if overlap > 0:
            chunks = self._add_overlap(chunks, overlap)
        
        logger.info(f"Generated {len(chunks)} chunks")
        return chunks
    
    def _add_overlap(self, chunks: List[str], overlap: int) -> List[str]:
        """청크에 겹침 추가"""
        if overlap <= 0 or len(chunks) < 2:
            return chunks
        
        overlapped_chunks = [chunks[0]]
        
        for i in range(1, len(chunks)):
            # 이전 청크의 마지막 overlap 문자
            prev_overlap = chunks[i-1][-overlap:] if len(chunks[i-1]) >= overlap else chunks[i-1]
            # 현재 청크에 겹침 추가
            overlapped_chunks.append(prev_overlap + chunks[i])
        
        return overlapped_chunks


class SentenceChunking(ChunkingStrategy):
    """
    문장 기반 청킹
    - 문장 단위로 먼저 분할
    - 그 다음 청크 크기에 맞게 병합
    """
    
    def chunk(self, text: str, chunk_size: int, overlap: int) -> List[str]:
        """문장 기반 청킹"""
        logger.info(f"Sentence chunking: size={chunk_size}, overlap={overlap}")
        
        # 문장으로 분할
        sentences = self._split_sentences(text)
        
        logger.info(f"Split into {len(sentences)} sentences")
        
        # 문장들을 청크 크기에 맞게 병합
        chunks = []
        current_chunk = ""
        
        for sentence in sentences:
            if len(current_chunk) + len(sentence) + 1 > chunk_size:
                if current_chunk:
                    chunks.append(current_chunk.strip())
                current_chunk = sentence
            else:
                if current_chunk:
                    current_chunk += " "
                current_chunk += sentence
        
        if current_chunk:
            chunks.append(current_chunk.strip())
        
        # 겹침 추가
        if overlap > 0:
            chunks = self._add_overlap_text(chunks, overlap)
        
        logger.info(f"Generated {len(chunks)} chunks")
        return chunks
    
    def _split_sentences(self, text: str) -> List[str]:
        """텍스트를 문장으로 분할"""
        # 정규식으로 문장 분할 (언어에 따라 다름)
        sentence_pattern = r'([^.!?。！？\n]+[.!?。！？\n]+)'
        sentences = re.findall(sentence_pattern, text)
        
        if not sentences:
            # 패턴이 없으면 단순 문장 분할
            sentences = re.split(r'[.!?\n]+', text)
        
        return [s.strip() for s in sentences if s.strip()]
    
    def _add_overlap_text(self, chunks: List[str], overlap: int) -> List[str]:
        """텍스트 기반 겹침 추가"""
        if len(chunks) < 2:
            return chunks
        
        overlapped = [chunks[0]]
        
        for i in range(1, len(chunks)):
            prev_chunk = chunks[i-1]
            curr_chunk = chunks[i]
            
            # 이전 청크의 마지막 문장들을 겹침으로 추가
            sentences = self._split_sentences(prev_chunk)
            overlap_text = ""
            
            for sentence in sentences[-2:]:  # 마지막 2개 문장
                if len(overlap_text) + len(sentence) < overlap:
                    overlap_text += sentence + " "
            
            overlapped.append(overlap_text.strip() + " " + curr_chunk)
        
        return overlapped


class TopicBasedChunking(ChunkingStrategy):
    """
    토픽 기반 청킹
    - 제목, 소제목으로 섹션 분할
    - 섹션별로 청크 생성
    """
    
    def chunk(self, text: str, chunk_size: int, overlap: int) -> List[str]:
        """토픽 기반 청킹"""
        logger.info(f"Topic-based chunking: size={chunk_size}, overlap={overlap}")
        
        # 제목 패턴 감지
        sections = self._extract_sections(text)
        
        logger.info(f"Found {len(sections)} sections")
        
        chunks = []
        for section_title, section_text in sections:
            # 섹션별 청킹
            section_chunks = self._chunk_section(section_title, section_text, chunk_size, overlap)
            chunks.extend(section_chunks)
        
        logger.info(f"Generated {len(chunks)} chunks")
        return chunks
    
    def _extract_sections(self, text: str) -> List[Tuple[str, str]]:
        """제목별 섹션 추출"""
        # 마크다운 제목 패턴
        pattern = r'^(#{1,6})\s+(.+?)$'
        sections = []
        
        matches = list(re.finditer(pattern, text, re.MULTILINE))
        
        if not matches:
            return [("전체", text)]
        
        for i, match in enumerate(matches):
            title = match.group(2)
            start = match.end() + 1  # 제목 이후
            
            if i + 1 < len(matches):
                end = matches[i + 1].start()
            else:
                end = len(text)
            
            section_text = text[start:end].strip()
            if section_text:
                sections.append((title, section_text))
        
        return sections
    
    def _chunk_section(self, title: str, text: str, chunk_size: int, overlap: int) -> List[str]:
        """섹션을 청크로 분할"""
        # 섹션 제목을 각 청크에 포함
        recurse_chunker = RecursiveCharacterChunking()
        chunks = recurse_chunker.chunk(text, chunk_size, overlap)
        
        # 제목 추가
        titled_chunks = [f"### {title}\n\n{chunk}" for chunk in chunks]
        return titled_chunks


class SlidingWindowChunking(ChunkingStrategy):
    """
    슬라이딩 윈도우 청킹
    - 고정 크기의 윈도우로 슬라이딩
    - 자동 겹침 제공
    """
    
    def chunk(self, text: str, chunk_size: int, overlap: int) -> List[str]:
        """슬라이딩 윈도우 청킹"""
        logger.info(f"Sliding window chunking: size={chunk_size}, overlap={overlap}")
        
        chunks = []
        start = 0
        
        while start < len(text):
            end = start + chunk_size
            chunks.append(text[start:end])
            
            # 다음 시작 위치 (겹침만큼 뒤로)
            start = end - overlap
            
            if start >= end:  # 겹침이 너무 크면 종료
                break
        
        logger.info(f"Generated {len(chunks)} chunks")
        return chunks


class ChunkingFactory:
    """청킹 전략 팩토리"""
    
    _strategies = {
        'recursive': RecursiveCharacterChunking,
        'sentence': SentenceChunking,
        'topic': TopicBasedChunking,
        'sliding_window': SlidingWindowChunking
    }
    
    @classmethod
    def get_chunker(cls, method: str = 'recursive') -> ChunkingStrategy:
        """청킹 전략 반환"""
        strategy_class = cls._strategies.get(method.lower())
        
        if not strategy_class:
            logger.warning(f"Unknown chunking method: {method}, using recursive")
            strategy_class = RecursiveCharacterChunking
        
        return strategy_class()
    
    @classmethod
    def chunk_text(
        cls,
        text: str,
        chunk_size: int,
        overlap: int,
        method: str = 'recursive'
    ) -> List[str]:
        """편의 메서드"""
        chunker = cls.get_chunker(method)
        return chunker.chunk(text, chunk_size, overlap)
