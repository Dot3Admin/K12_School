"""
DOCX 프로세서
- python-docx: 텍스트, 표, 스타일 추출
- PIL: 이미지 추출
"""

import os
import io
from typing import Dict, List
import logging

logger = logging.getLogger(__name__)

try:
    from docx import Document
    from docx.shared import Pt, Inches
    DOCX_AVAILABLE = True
except ImportError:
    DOCX_AVAILABLE = False
    logger.error("python-docx not available")

try:
    from PIL import Image
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False

from . import BaseProcessor


class DOCXProcessor(BaseProcessor):
    """Word 문서 (.docx, .doc) 처리"""
    
    def process(self, file_path: str) -> Dict:
        """
        DOCX 처리
        
        Returns:
            {
                'text': str,
                'tables': [list of tables],
                'images': [list of image paths],
                'formulas': [],
                'metadata': {document info}
            }
        """
        if not DOCX_AVAILABLE:
            raise RuntimeError("python-docx not installed")
        
        logger.info(f"Processing DOCX: {file_path}")
        
        result = {
            'text': '',
            'tables': [],
            'images': [],
            'formulas': [],
            'metadata': {}
        }
        
        try:
            doc = Document(file_path)
            
            # Step 1: 텍스트 추출 (구조 유지)
            result['text'] = self._extract_text(doc)
            
            # Step 2: 표 추출
            result['tables'] = self._extract_tables(doc)
            
            # Step 3: 이미지 추출
            result['images'] = self._extract_images(doc, file_path)
            
            # Step 4: 메타데이터
            result['metadata'] = self._extract_metadata(doc, file_path)
            
        except Exception as e:
            logger.error(f"DOCX processing error: {e}")
            raise
        
        logger.info(f"DOCX processing complete: {len(result['text'])} chars, {len(result['tables'])} tables")
        
        return result
    
    def _extract_text(self, doc) -> str:
        """
        문서 텍스트 추출 (구조 유지)
        """
        text_parts = []
        
        for element in doc.element.body:
            # 단락
            if element.tag.endswith('p'):
                para = None
                for p in doc.paragraphs:
                    if p._element == element:
                        para = p
                        break
                
                if para:
                    text = para.text.strip()
                    
                    if text:
                        # 제목 레벨 추출
                        style = para.style.name if para.style else 'Normal'
                        
                        if 'Heading' in style:
                            level = int(style.split()[-1]) if any(c.isdigit() for c in style) else 1
                            text_parts.append(f"{'#' * level} {text}")
                        else:
                            text_parts.append(text)
            
            # 표
            elif element.tag.endswith('tbl'):
                text_parts.append("[TABLE]")
        
        return '\n\n'.join(text_parts)
    
    def _extract_tables(self, doc) -> List[Dict]:
        """
        표 추출
        """
        tables = []
        
        for table_index, table in enumerate(doc.tables):
            table_dict = {
                'id': f'table_{table_index:03d}',
                'data': [],
                'shape': (len(table.rows), len(table.columns))
            }
            
            for row_index, row in enumerate(table.rows):
                row_data = []
                
                for cell in row.cells:
                    # 셀 텍스트 추출
                    cell_text = ''.join([p.text for p in cell.paragraphs])
                    row_data.append(cell_text)
                
                table_dict['data'].append(row_data)
            
            tables.append(table_dict)
        
        logger.info(f"Extracted {len(tables)} tables")
        return tables
    
    def _extract_images(self, doc, file_path: str) -> List[str]:
        """
        이미지 추출 (문서 내 임베딩된 이미지)
        """
        image_paths = []
        temp_dir = 'temp'
        os.makedirs(temp_dir, exist_ok=True)
        
        try:
            from docx.oxml import parse_xml
            from docx.opc.constants import RELATIONSHIP_TARGET_MODE
            
            image_count = 0
            
            # 문서의 관계(relationships)에서 이미지 찾기
            for rel in doc.part.rels.values():
                if "image" in rel.target_ref:
                    image_part = rel.target_part
                    
                    # 이미지 데이터 추출
                    image_bytes = image_part.blob
                    
                    # 확장자 결정
                    content_type = image_part.content_type
                    ext = self._get_image_extension(content_type)
                    
                    # 이미지 저장
                    image_filename = f"{temp_dir}/image_{image_count:03d}.{ext}"
                    
                    with open(image_filename, 'wb') as f:
                        f.write(image_bytes)
                    
                    image_paths.append(image_filename)
                    image_count += 1
            
            logger.info(f"Extracted {len(image_paths)} images")
            
        except Exception as e:
            logger.warning(f"Image extraction failed: {e}")
        
        return image_paths
    
    def _extract_metadata(self, doc, file_path: str) -> Dict:
        """
        문서 메타데이터 추출
        """
        metadata = {
            'file_size': os.path.getsize(file_path),
            'file_name': os.path.basename(file_path),
            'total_paragraphs': len(doc.paragraphs),
            'total_tables': len(doc.tables),
        }
        
        # 핵심 속성 추출
        try:
            core_props = doc.core_properties
            
            if core_props.title:
                metadata['title'] = core_props.title
            if core_props.author:
                metadata['author'] = core_props.author
            if core_props.subject:
                metadata['subject'] = core_props.subject
            if core_props.created:
                metadata['created'] = str(core_props.created)
            if core_props.modified:
                metadata['modified'] = str(core_props.modified)
                
        except Exception as e:
            logger.warning(f"Core properties extraction failed: {e}")
        
        return metadata
    
    @staticmethod
    def _get_image_extension(content_type: str) -> str:
        """
        MIME 타입에서 파일 확장자 추출
        """
        mime_to_ext = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/gif': 'gif',
            'image/bmp': 'bmp',
            'image/webp': 'webp',
            'image/tiff': 'tiff'
        }
        
        return mime_to_ext.get(content_type, 'jpg')
