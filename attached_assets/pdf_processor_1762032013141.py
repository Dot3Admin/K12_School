"""
PDF 프로세서
- Marker: 텍스트 + 수식 추출
- Camelot: 표 추출
- PIL + pytesseract: OCR
- PDF2Image + PIL: 이미지 추출
"""

import os
import io
from pathlib import Path
from typing import Dict, List
import logging

logger = logging.getLogger(__name__)

try:
    from marker.convert import convert_single_pdf
    from marker.models import load_all_models
    MARKER_AVAILABLE = True
except ImportError:
    MARKER_AVAILABLE = False
    logger.warning("Marker not available, will use PyMuPDF as fallback")

try:
    import fitz  # PyMuPDF
    PYMUPDF_AVAILABLE = True
except ImportError:
    PYMUPDF_AVAILABLE = False

try:
    import camelot
    CAMELOT_AVAILABLE = True
except ImportError:
    CAMELOT_AVAILABLE = False
    logger.warning("Camelot not available, tables won't be extracted")

try:
    from pdf2image import convert_from_path
    PDF2IMAGE_AVAILABLE = True
except ImportError:
    PDF2IMAGE_AVAILABLE = False
    logger.warning("pdf2image not available")

try:
    import pytesseract
    from PIL import Image
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False
    logger.warning("pytesseract/PIL not available, OCR disabled")


from . import BaseProcessor


class PDFProcessor(BaseProcessor):
    """PDF 파일 처리"""
    
    def __init__(self):
        self.marker_models = None
    
    def process(self, file_path: str) -> Dict:
        """
        PDF 처리
        
        Returns:
            {
                'text': str,
                'tables': [list of tables],
                'images': [list of image paths],
                'formulas': [list of formulas],
                'metadata': {pdf info}
            }
        """
        logger.info(f"Processing PDF: {file_path}")
        
        result = {
            'text': '',
            'tables': [],
            'images': [],
            'formulas': [],
            'metadata': {}
        }
        
        # Step 1: 텍스트 + 수식 추출
        try:
            text_data = self._extract_text_and_formulas(file_path)
            result['text'] = text_data['text']
            result['formulas'] = text_data.get('formulas', [])
        except Exception as e:
            logger.error(f"Text extraction failed: {e}")
        
        # Step 2: 표 추출
        try:
            tables = self._extract_tables(file_path)
            result['tables'] = tables
        except Exception as e:
            logger.warning(f"Table extraction failed: {e}")
        
        # Step 3: 이미지 추출
        try:
            images = self._extract_images(file_path)
            result['images'] = images
        except Exception as e:
            logger.warning(f"Image extraction failed: {e}")
        
        # Step 4: 메타데이터
        try:
            metadata = self._extract_metadata(file_path)
            result['metadata'] = metadata
        except Exception as e:
            logger.warning(f"Metadata extraction failed: {e}")
        
        logger.info(f"PDF processing complete: {len(result['text'])} chars, {len(result['tables'])} tables, {len(result['images'])} images")
        
        return result
    
    def _extract_text_and_formulas(self, file_path: str) -> Dict:
        """
        Marker 또는 PyMuPDF로 텍스트 + 수식 추출
        """
        result = {'text': '', 'formulas': []}
        
        # Marker 사용 (권장)
        if MARKER_AVAILABLE:
            try:
                logger.info("Using Marker for text extraction")
                
                if self.marker_models is None:
                    logger.info("Loading Marker models (first time)...")
                    self.marker_models = load_all_models()
                
                full_text, metadata, images = convert_single_pdf(
                    file_path,
                    self.marker_models
                )
                
                result['text'] = full_text
                
                # 수식 추출 (Marker는 LaTeX로 변환함)
                formulas = self._extract_formulas_from_text(full_text)
                result['formulas'] = formulas
                
                return result
                
            except Exception as e:
                logger.error(f"Marker failed: {e}, falling back to PyMuPDF")
        
        # PyMuPDF 폴백
        if PYMUPDF_AVAILABLE:
            try:
                logger.info("Using PyMuPDF for text extraction")
                doc = fitz.open(file_path)
                
                text_parts = []
                formulas = []
                
                for page_num, page in enumerate(doc):
                    # 텍스트 추출
                    text = page.get_text()
                    text_parts.append(f"--- Page {page_num + 1} ---\n{text}")
                    
                    # 수식 인식 (간단한 패턴 매칭)
                    page_formulas = self._detect_formulas(page)
                    formulas.extend(page_formulas)
                
                doc.close()
                
                result['text'] = '\n'.join(text_parts)
                result['formulas'] = formulas
                
                return result
                
            except Exception as e:
                logger.error(f"PyMuPDF also failed: {e}")
        
        raise RuntimeError("Neither Marker nor PyMuPDF available")
    
    def _extract_tables(self, file_path: str) -> List[Dict]:
        """
        Camelot으로 표 추출
        """
        if not CAMELOT_AVAILABLE:
            logger.warning("Camelot not available")
            return []
        
        try:
            logger.info("Extracting tables with Camelot")
            tables = camelot.read_pdf(file_path, pages='all', flavor='lattice')
            
            result_tables = []
            for i, table in enumerate(tables):
                # DataFrame to dict
                table_dict = {
                    'id': f'table_{i:03d}',
                    'data': table.df.to_dict('records'),
                    'shape': table.df.shape,
                    'accuracy': float(table.accuracy) if hasattr(table, 'accuracy') else 0.0
                }
                result_tables.append(table_dict)
            
            logger.info(f"Extracted {len(result_tables)} tables")
            return result_tables
            
        except Exception as e:
            logger.error(f"Camelot extraction failed: {e}")
            return []
    
    def _extract_images(self, file_path: str) -> List[str]:
        """
        PDF에서 이미지 추출 및 저장
        """
        image_paths = []
        temp_dir = 'temp'
        os.makedirs(temp_dir, exist_ok=True)
        
        try:
            # PyMuPDF로 이미지 추출
            if PYMUPDF_AVAILABLE:
                logger.info("Extracting images with PyMuPDF")
                doc = fitz.open(file_path)
                
                for page_num, page in enumerate(doc):
                    image_list = page.get_images()
                    
                    for img_index, img in enumerate(image_list):
                        xref = img[0]
                        pix = fitz.Pixmap(doc, xref)
                        
                        # 이미지 저장
                        image_filename = f"{temp_dir}/page_{page_num:03d}_img_{img_index:02d}.png"
                        
                        if pix.n - pix.alpha < 4:  # GRAY or RGB
                            pix.save(image_filename)
                        else:  # CMYK
                            pix = fitz.Pixmap(fitz.csRGB, pix)
                            pix.save(image_filename)
                        
                        image_paths.append(image_filename)
                
                doc.close()
            
            # pdf2image 사용 (더 나은 해상도)
            if PDF2IMAGE_AVAILABLE and len(image_paths) == 0:
                logger.info("Extracting images with pdf2image")
                images = convert_from_path(file_path, dpi=150)
                
                for page_num, image in enumerate(images):
                    image_filename = f"{temp_dir}/page_{page_num:03d}.png"
                    image.save(image_filename, 'PNG')
                    image_paths.append(image_filename)
            
            logger.info(f"Extracted {len(image_paths)} images")
            return image_paths
            
        except Exception as e:
            logger.error(f"Image extraction failed: {e}")
            return image_paths
    
    def _extract_metadata(self, file_path: str) -> Dict:
        """
        PDF 메타데이터 추출
        """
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
    
    def _extract_formulas_from_text(self, text: str) -> List[str]:
        """
        텍스트에서 수식 패턴 추출 (간단한 정규식)
        """
        import re
        
        formulas = []
        
        # LaTeX 수식 패턴 (Marker가 변환한 형태)
        latex_pattern = r'\$\$.*?\$\$|\$.*?\$'
        matches = re.findall(latex_pattern, text, re.DOTALL)
        formulas.extend(matches)
        
        return formulas
    
    def _detect_formulas(self, page) -> List[str]:
        """
        페이지에서 수식 영역 감지 (고급)
        """
        # 이 부분은 간단하게 구현
        # 실제로는 이미지 분석이 필요함
        return []
