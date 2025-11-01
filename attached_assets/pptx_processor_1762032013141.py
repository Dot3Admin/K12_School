"""
PowerPoint 프로세서
- python-pptx: 슬라이드 텍스트, 표 추출
- PIL: 이미지 추출
"""

import os
import io
from typing import Dict, List
import logging

logger = logging.getLogger(__name__)

try:
    from pptx import Presentation
    from pptx.util import Inches, Pt
    PPTX_AVAILABLE = True
except ImportError:
    PPTX_AVAILABLE = False
    logger.error("python-pptx not available")

try:
    from PIL import Image
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False

from . import BaseProcessor


class PPTXProcessor(BaseProcessor):
    """PowerPoint 파일 (.pptx, .ppt) 처리"""
    
    def process(self, file_path: str) -> Dict:
        """
        PowerPoint 처리
        
        Returns:
            {
                'text': str,
                'tables': [list of tables],
                'images': [list of image paths],
                'formulas': [],
                'metadata': {presentation info}
            }
        """
        if not PPTX_AVAILABLE:
            raise RuntimeError("python-pptx not installed")
        
        logger.info(f"Processing PPTX: {file_path}")
        
        result = {
            'text': '',
            'tables': [],
            'images': [],
            'formulas': [],
            'metadata': {}
        }
        
        try:
            prs = Presentation(file_path)
            
            # Step 1: 슬라이드별 텍스트 추출
            result['text'] = self._extract_text(prs)
            
            # Step 2: 표 추출
            result['tables'] = self._extract_tables(prs)
            
            # Step 3: 이미지 추출
            result['images'] = self._extract_images(prs)
            
            # Step 4: 메타데이터
            result['metadata'] = self._extract_metadata(prs, file_path)
            
        except Exception as e:
            logger.error(f"PPTX processing error: {e}")
            raise
        
        logger.info(f"PPTX processing complete: {len(result['text'])} chars, {len(result['tables'])} tables")
        
        return result
    
    def _extract_text(self, prs) -> str:
        """
        모든 슬라이드에서 텍스트 추출 (구조 유지)
        """
        text_parts = []
        
        for slide_num, slide in enumerate(prs.slides, 1):
            text_parts.append(f"# Slide {slide_num}")
            
            for shape in slide.shapes:
                if hasattr(shape, "text"):
                    text = shape.text.strip()
                    
                    if text:
                        # 텍스트 프레임인 경우 (제목, 본문)
                        if hasattr(shape, "text_frame"):
                            # 단락별 수준 반영
                            for paragraph in shape.text_frame.paragraphs:
                                para_text = paragraph.text.strip()
                                if para_text:
                                    level = paragraph.level if hasattr(paragraph, 'level') else 0
                                    indent = "  " * level
                                    text_parts.append(f"{indent}- {para_text}")
                        else:
                            text_parts.append(f"- {text}")
            
            text_parts.append("")  # 빈 줄로 구분
        
        return '\n'.join(text_parts)
    
    def _extract_tables(self, prs) -> List[Dict]:
        """
        슬라이드에서 표 추출
        """
        tables = []
        table_index = 0
        
        for slide_num, slide in enumerate(prs.slides, 1):
            for shape in slide.shapes:
                # 표 확인
                if shape.has_table:
                    table = shape.table
                    
                    table_dict = {
                        'id': f'table_{table_index:03d}',
                        'slide': slide_num,
                        'data': [],
                        'shape': (len(table.rows), len(table.columns))
                    }
                    
                    for row_idx, row in enumerate(table.rows):
                        row_data = []
                        
                        for cell in row.cells:
                            # 셀 텍스트 추출
                            cell_text = ''.join([p.text for p in cell.text_frame.paragraphs])
                            row_data.append(cell_text)
                        
                        table_dict['data'].append(row_data)
                    
                    tables.append(table_dict)
                    table_index += 1
        
        logger.info(f"Extracted {len(tables)} tables")
        return tables
    
    def _extract_images(self, prs) -> List[str]:
        """
        슬라이드에서 이미지 추출
        """
        image_paths = []
        temp_dir = 'temp'
        os.makedirs(temp_dir, exist_ok=True)
        
        try:
            image_count = 0
            
            for slide_num, slide in enumerate(prs.slides, 1):
                for shape in slide.shapes:
                    # 그림 확인
                    if shape.shape_type == 13:  # MSO_SHAPE_TYPE.PICTURE
                        try:
                            # 이미지 데이터 추출
                            image = shape.image
                            image_bytes = image.blob
                            
                            # 확장자 결정
                            ext = image.ext
                            
                            # 이미지 저장
                            image_filename = f"{temp_dir}/slide_{slide_num:02d}_img_{image_count:02d}.{ext}"
                            
                            with open(image_filename, 'wb') as f:
                                f.write(image_bytes)
                            
                            image_paths.append(image_filename)
                            image_count += 1
                            
                        except Exception as e:
                            logger.warning(f"Failed to extract image from slide {slide_num}: {e}")
            
            logger.info(f"Extracted {len(image_paths)} images")
            
        except Exception as e:
            logger.warning(f"Image extraction failed: {e}")
        
        return image_paths
    
    def _extract_metadata(self, prs, file_path: str) -> Dict:
        """
        프레젠테이션 메타데이터 추출
        """
        metadata = {
            'file_size': os.path.getsize(file_path),
            'file_name': os.path.basename(file_path),
            'total_slides': len(prs.slides),
        }
        
        # 슬라이드 크기
        if hasattr(prs, 'slide_width') and hasattr(prs, 'slide_height'):
            metadata['slide_width'] = prs.slide_width
            metadata['slide_height'] = prs.slide_height
        
        # 프레젠테이션 속성
        try:
            core_props = prs.core_properties
            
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
            logger.warning(f"Properties extraction failed: {e}")
        
        return metadata
