"""
Processors 모듈
파일 형식별 처리기 팩토리
"""

from pathlib import Path
from typing import Dict
import logging

logger = logging.getLogger(__name__)


class BaseProcessor:
    """모든 프로세서의 기본 클래스"""
    
    def process(self, file_path: str) -> Dict:
        """
        파일 처리 (하위 클래스에서 구현)
        
        Returns:
            {
                'text': str,
                'tables': [...],
                'images': [...],
                'formulas': [...],
                'metadata': {...}
            }
        """
        raise NotImplementedError


def get_processor(file_path: str) -> BaseProcessor:
    """
    파일 경로에 따라 적절한 프로세서 반환
    
    Args:
        file_path: 파일 경로
    
    Returns:
        BaseProcessor 인스턴스
    """
    ext = Path(file_path).suffix.lower()
    
    if ext == '.pdf':
        from .pdf_processor import PDFProcessor
        return PDFProcessor()
    
    elif ext in ['.docx', '.doc']:
        from .docx_processor import DOCXProcessor
        return DOCXProcessor()
    
    elif ext in ['.xlsx', '.xls', '.csv']:
        from .excel_processor import ExcelProcessor
        return ExcelProcessor()
    
    elif ext in ['.pptx', '.ppt']:
        from .pptx_processor import PPTXProcessor
        return PPTXProcessor()
    
    elif ext in ['.txt', '.md', '.rst']:
        from .text_processor import TextProcessor
        return TextProcessor()
    
    else:
        raise ValueError(f"지원하지 않는 파일 형식: {ext}")


__all__ = ['BaseProcessor', 'get_processor']
