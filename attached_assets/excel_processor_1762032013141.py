"""
Excel 프로세서
- pandas: 기본 데이터 처리
- openpyxl: 고급 스타일/차트 추출
- pillow: 차트를 이미지로 추출
"""

import os
from typing import Dict, List
import logging

logger = logging.getLogger(__name__)

try:
    import pandas as pd
    PANDAS_AVAILABLE = True
except ImportError:
    PANDAS_AVAILABLE = False
    logger.error("pandas not available")

try:
    from openpyxl import load_workbook
    from openpyxl.drawing.image import Image as XLImage
    OPENPYXL_AVAILABLE = True
except ImportError:
    OPENPYXL_AVAILABLE = False
    logger.warning("openpyxl not available")

try:
    from PIL import Image
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False

from . import BaseProcessor


class ExcelProcessor(BaseProcessor):
    """Excel 파일 (.xlsx, .xls, .csv) 처리"""
    
    def process(self, file_path: str) -> Dict:
        """
        Excel 처리
        
        Returns:
            {
                'text': str (모든 테이블을 텍스트로),
                'tables': [list of tables/sheets],
                'images': [list of embedded images],
                'formulas': [list of formulas],
                'metadata': {sheet info}
            }
        """
        if not PANDAS_AVAILABLE:
            raise RuntimeError("pandas not installed")
        
        logger.info(f"Processing Excel: {file_path}")
        
        result = {
            'text': '',
            'tables': [],
            'images': [],
            'formulas': [],
            'metadata': {}
        }
        
        try:
            # CSV인 경우
            if file_path.lower().endswith('.csv'):
                df = pd.read_csv(file_path)
                result['tables'] = [self._dataframe_to_table(df, 'Sheet1', 0)]
                result['text'] = df.to_string()
                result['metadata'] = {
                    'file_type': 'csv',
                    'shape': df.shape,
                    'columns': list(df.columns)
                }
            else:
                # XLSX/XLS인 경우
                excel_file = pd.ExcelFile(file_path)
                
                # 모든 시트 읽기
                all_dfs = {}
                for sheet_name in excel_file.sheet_names:
                    df = pd.read_excel(file_path, sheet_name=sheet_name)
                    all_dfs[sheet_name] = df
                    
                    # 테이블 생성
                    table_dict = self._dataframe_to_table(df, sheet_name, len(result['tables']))
                    result['tables'].append(table_dict)
                
                # 텍스트 결합
                text_parts = []
                for sheet_name, df in all_dfs.items():
                    text_parts.append(f"=== {sheet_name} ===\n{df.to_string()}")
                result['text'] = '\n\n'.join(text_parts)
                
                # 메타데이터
                result['metadata'] = {
                    'file_type': 'xlsx/xls',
                    'sheet_names': excel_file.sheet_names,
                    'total_sheets': len(excel_file.sheet_names)
                }
                
                # 수식 및 이미지 추출 (openpyxl 사용)
                if OPENPYXL_AVAILABLE:
                    formulas = self._extract_formulas(file_path)
                    result['formulas'] = formulas
                    
                    images = self._extract_images(file_path)
                    result['images'] = images
            
        except Exception as e:
            logger.error(f"Excel processing error: {e}")
            raise
        
        logger.info(f"Excel processing complete: {len(result['tables'])} sheets")
        
        return result
    
    def _dataframe_to_table(self, df: pd.DataFrame, sheet_name: str, index: int) -> Dict:
        """
        DataFrame을 테이블 딕셔너리로 변환
        """
        table_dict = {
            'id': f'table_{index:03d}',
            'sheet_name': sheet_name,
            'data': df.to_dict('records'),
            'shape': df.shape,
            'columns': list(df.columns),
            'dtypes': {col: str(dtype) for col, dtype in df.dtypes.items()}
        }
        
        return table_dict
    
    def _extract_formulas(self, file_path: str) -> List[Dict]:
        """
        Excel 수식 추출
        """
        if not OPENPYXL_AVAILABLE:
            return []
        
        formulas = []
        
        try:
            wb = load_workbook(file_path)
            
            for sheet_idx, sheet in enumerate(wb.sheetnames):
                ws = wb[sheet]
                
                for row in ws.iter_rows():
                    for cell in row:
                        if cell.value and isinstance(cell.value, str) and cell.value.startswith('='):
                            formula_dict = {
                                'sheet': sheet,
                                'cell': cell.coordinate,
                                'formula': cell.value,
                                'value': cell.value  # 계산된 값
                            }
                            formulas.append(formula_dict)
            
            wb.close()
            logger.info(f"Extracted {len(formulas)} formulas")
            
        except Exception as e:
            logger.warning(f"Formula extraction failed: {e}")
        
        return formulas
    
    def _extract_images(self, file_path: str) -> List[str]:
        """
        Excel에 임베딩된 이미지 추출
        """
        if not OPENPYXL_AVAILABLE:
            return []
        
        image_paths = []
        temp_dir = 'temp'
        os.makedirs(temp_dir, exist_ok=True)
        
        try:
            wb = load_workbook(file_path)
            
            image_count = 0
            
            for sheet in wb.sheetnames:
                ws = wb[sheet]
                
                # 그리기 객체 확인
                if hasattr(ws, '_images'):
                    for idx, image in enumerate(ws._images):
                        if hasattr(image, 'image'):
                            image_data = image.image
                            
                            # 이미지 저장
                            ext = self._get_image_extension(image_data.content_type)
                            image_filename = f"{temp_dir}/chart_{image_count:03d}.{ext}"
                            
                            with open(image_filename, 'wb') as f:
                                f.write(image_data.blob)
                            
                            image_paths.append(image_filename)
                            image_count += 1
                
                # 차트 추출 (간단한 방식)
                if hasattr(ws, '_charts'):
                    for chart in ws._charts:
                        # 차트 정보 로깅
                        logger.info(f"Found chart: {chart.type} on sheet {sheet}")
            
            wb.close()
            logger.info(f"Extracted {len(image_paths)} images")
            
        except Exception as e:
            logger.warning(f"Image extraction failed: {e}")
        
        return image_paths
    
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
            'image/webp': 'webp'
        }
        
        return mime_to_ext.get(content_type, 'jpg')
