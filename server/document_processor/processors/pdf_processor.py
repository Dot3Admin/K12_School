import os
import re
from pathlib import Path
from typing import Dict, List
import logging

logger = logging.getLogger(__name__)

try:
    import fitz
    PYMUPDF_AVAILABLE = True
except ImportError:
    PYMUPDF_AVAILABLE = False
    logger.warning("PyMuPDF not available")

from . import BaseProcessor


class PDFProcessor(BaseProcessor):
    def process(self, file_path: str) -> Dict:
        logger.info(f"Processing PDF: {file_path}")
        
        result = {
            'text': '',
            'tables': [],
            'images': [],
            'formulas': [],
            'metadata': {}
        }
        
        try:
            text_data = self._extract_text_and_formulas(file_path)
            result['text'] = text_data['text']
            result['formulas'] = text_data.get('formulas', [])
        except Exception as e:
            logger.error(f"Text extraction failed: {e}")
        
        try:
            metadata = self._extract_metadata(file_path)
            result['metadata'] = metadata
        except Exception as e:
            logger.warning(f"Metadata extraction failed: {e}")
        
        logger.info(f"PDF processing complete: {len(result['text'])} chars")
        
        return result
    
    def _extract_text_and_formulas(self, file_path: str) -> Dict:
        result = {'text': '', 'formulas': []}
        
        if PYMUPDF_AVAILABLE:
            try:
                logger.info("Using PyMuPDF for text extraction")
                doc = fitz.open(file_path)
                
                text_parts = []
                formulas = []
                
                for page_num, page in enumerate(doc):
                    text = page.get_text()
                    text_parts.append(f"--- Page {page_num + 1} ---\n{text}")
                    
                    page_formulas = self._detect_formulas(page)
                    formulas.extend(page_formulas)
                
                doc.close()
                
                result['text'] = '\n'.join(text_parts)
                result['formulas'] = formulas
                
                return result
                
            except Exception as e:
                logger.error(f"PyMuPDF failed: {e}")
        
        raise RuntimeError("PyMuPDF not available")
    
    def _extract_metadata(self, file_path: str) -> Dict:
        metadata = {
            'file_size': os.path.getsize(file_path),
            'file_name': os.path.basename(file_path)
        }
        
        try:
            if PYMUPDF_AVAILABLE:
                doc = fitz.open(file_path)
                
                metadata.update({
                    'total_pages': doc.page_count,
                    'metadata': doc.metadata,
                    'is_encrypted': doc.is_encrypted
                })
                
                doc.close()
        except Exception as e:
            logger.warning(f"Metadata extraction partial: {e}")
        
        return metadata
    
    def _detect_formulas(self, page) -> List[str]:
        return []
