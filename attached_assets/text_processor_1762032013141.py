"""
텍스트 파일 프로세서
- txt, md, rst 파일 처리
- 마크다운 구조 파싱 (옵션)
"""

import os
import re
from typing import Dict, List
import logging

logger = logging.getLogger(__name__)

from . import BaseProcessor


class TextProcessor(BaseProcessor):
    """텍스트 파일 (.txt, .md, .rst) 처리"""
    
    def process(self, file_path: str) -> Dict:
        """
        텍스트 파일 처리
        
        Returns:
            {
                'text': str,
                'tables': [마크다운 테이블],
                'images': [],
                'formulas': [LaTeX 수식],
                'metadata': {file info}
            }
        """
        logger.info(f"Processing text file: {file_path}")
        
        result = {
            'text': '',
            'tables': [],
            'images': [],
            'formulas': [],
            'metadata': {}
        }
        
        try:
            # 파일 읽기
            with open(file_path, 'r', encoding='utf-8') as f:
                content = f.read()
            
            result['text'] = content
            
            # 파일 형식 판단
            file_ext = os.path.splitext(file_path)[1].lower()
            
            # 마크다운 파일
            if file_ext == '.md':
                result['tables'] = self._extract_markdown_tables(content)
                result['formulas'] = self._extract_latex_formulas(content)
            
            # RST 파일
            elif file_ext == '.rst':
                result['tables'] = self._extract_rst_tables(content)
                result['formulas'] = self._extract_latex_formulas(content)
            
            # 모든 파일에서 코드 블록 내 LaTeX 검색
            result['formulas'] = self._extract_all_formulas(content)
            
            # 메타데이터
            result['metadata'] = self._extract_metadata(file_path, content)
            
        except Exception as e:
            logger.error(f"Text file processing error: {e}")
            raise
        
        logger.info(f"Text file processing complete: {len(result['text'])} chars")
        
        return result
    
    def _extract_markdown_tables(self, content: str) -> List[Dict]:
        """
        마크다운 테이블 추출
        
        형식:
        | 헤더1 | 헤더2 |
        |-------|-------|
        | 데이터1 | 데이터2 |
        """
        tables = []
        table_pattern = r'^\|.*\|.*\n\|[\s\-|:]*\|[\s\-|:]*\n(?:\|.*\|.*\n)*'
        
        matches = re.finditer(table_pattern, content, re.MULTILINE)
        
        for table_idx, match in enumerate(matches):
            table_text = match.group(0)
            lines = table_text.strip().split('\n')
            
            if len(lines) < 2:
                continue
            
            # 헤더 행 파싱
            header_line = lines[0]
            headers = [h.strip() for h in header_line.split('|')[1:-1]]
            
            # 데이터 행 파싱
            data_rows = []
            for line in lines[2:]:  # 구분선 건너뛰기
                if line.strip():
                    row = [cell.strip() for cell in line.split('|')[1:-1]]
                    data_rows.append(row)
            
            if data_rows:
                table_dict = {
                    'id': f'table_{table_idx:03d}',
                    'format': 'markdown',
                    'headers': headers,
                    'data': data_rows,
                    'shape': (len(data_rows), len(headers))
                }
                tables.append(table_dict)
        
        logger.info(f"Extracted {len(tables)} markdown tables")
        return tables
    
    def _extract_rst_tables(self, content: str) -> List[Dict]:
        """
        reStructuredText 테이블 추출
        
        형식:
        +-------+-------+
        | A     | B     |
        +=======+=======+
        | 1     | 2     |
        +-------+-------+
        """
        tables = []
        
        # 간단한 구현: +--- 패턴으로 시작하는 섹션
        table_pattern = r'^\+[-=+]+\n(?:\|.*\n)+\+[-=+]+\n'
        
        matches = re.finditer(table_pattern, content, re.MULTILINE)
        
        for table_idx, match in enumerate(matches):
            table_text = match.group(0)
            
            # 이 부분은 복잡하므로 간단하게 처리
            table_dict = {
                'id': f'table_{table_idx:03d}',
                'format': 'rst',
                'raw_text': table_text.strip()
            }
            tables.append(table_dict)
        
        logger.info(f"Extracted {len(tables)} RST tables")
        return tables
    
    def _extract_latex_formulas(self, content: str) -> List[str]:
        """
        LaTeX 수식 추출
        
        패턴:
        - 인라인: $...$
        - 디스플레이: $$...$$
        - \[...\]
        - \(...\)
        """
        formulas = []
        
        # 디스플레이 수식: $$...$$
        display_pattern = r'\$\$(.+?)\$\$'
        display_matches = re.findall(display_pattern, content, re.DOTALL)
        formulas.extend([f"$${m}$$" for m in display_matches])
        
        # 인라인 수식: $...$
        inline_pattern = r'(?<!\$)\$(?!\$)(.+?)(?<!\$)\$(?!\$)'
        inline_matches = re.findall(inline_pattern, content)
        formulas.extend([f"${m}$" for m in inline_matches])
        
        # \[...\]
        bracket_pattern = r'\\\\?\[(.+?)\\\\?\]'
        bracket_matches = re.findall(bracket_pattern, content, re.DOTALL)
        formulas.extend([f"\\[{m}\\]" for m in bracket_matches])
        
        # \(...\)
        paren_pattern = r'\\\\?\((.+?)\\\\?\)'
        paren_matches = re.findall(paren_pattern, content)
        formulas.extend([f"\\({m}\\)" for m in paren_matches])
        
        return list(set(formulas))  # 중복 제거
    
    def _extract_all_formulas(self, content: str) -> List[str]:
        """
        모든 형식의 수식 추출 (더 포괄적)
        """
        all_formulas = self._extract_latex_formulas(content)
        
        # 환경 수식 (align, equation 등)
        env_pattern = r'\\begin\{(equation|align|gather|multline)\*?\}(.+?)\\end\{\1\*?\}'
        env_matches = re.findall(env_pattern, content, re.DOTALL)
        for env_type, formula in env_matches:
            all_formulas.append(f"\\begin{{{env_type}}}{formula}\\end{{{env_type}}}")
        
        return all_formulas
    
    def _extract_metadata(self, file_path: str, content: str) -> Dict:
        """
        파일 메타데이터 추출
        """
        file_ext = os.path.splitext(file_path)[1].lower()
        
        metadata = {
            'file_size': os.path.getsize(file_path),
            'file_name': os.path.basename(file_path),
            'file_type': file_ext[1:],  # 확장자 (txt, md, rst)
            'lines': len(content.split('\n')),
            'characters': len(content),
            'words': len(content.split())
        }
        
        # 마크다운 제목 추출
        if file_ext == '.md':
            headings = re.findall(r'^#{1,6}\s+(.+)$', content, re.MULTILINE)
            metadata['headings'] = headings
            
            # YAML 프론트매터 확인
            if content.startswith('---'):
                frontmatter_match = re.match(r'^---\n(.*?)\n---', content, re.DOTALL)
                if frontmatter_match:
                    metadata['has_frontmatter'] = True
                    frontmatter_lines = frontmatter_match.group(1).split('\n')
                    metadata['frontmatter_lines'] = len(frontmatter_lines)
        
        # RST 섹션 제목 추출
        elif file_ext == '.rst':
            # RST는 여러 방식으로 제목을 표시
            headings = re.findall(r'^([^\n]+)\n([-=`:"\'~^_*+#<>]{3,})', content, re.MULTILINE)
            metadata['headings'] = [h[0] for h in headings]
        
        return metadata
