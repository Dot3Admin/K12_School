"""
Vision Analyzer
OpenAI Vision API를 사용한 고급 이미지 분석
- 차트 분석 (막대, 선, 파이 등)
- 지도/노선도 분석
- 다이어그램 분석
- 복잡한 이미지 이해
"""

import os
import base64
import json
import logging
from typing import List, Dict, Optional
from pathlib import Path

logger = logging.getLogger(__name__)

try:
    from openai import OpenAI
    OPENAI_AVAILABLE = True
except ImportError:
    OPENAI_AVAILABLE = False
    logger.error("openai package not available")

try:
    from PIL import Image
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False


class VisionAnalyzer:
    """Vision API를 사용한 이미지 분석"""
    
    def __init__(self, api_key: str, model: str = "gpt-4o", temperature: float = 0.3):
        """
        Vision Analyzer 초기화
        
        Args:
            api_key: OpenAI API 키
            model: 사용할 모델 (기본값: gpt-4o)
            temperature: 응답 창의성 (0-1)
        """
        if not OPENAI_AVAILABLE:
            raise RuntimeError("openai package not installed")
        
        self.client = OpenAI(api_key=api_key)
        self.model = model
        self.temperature = temperature
        self.api_calls = 0
        
        logger.info(f"Vision Analyzer initialized with model: {model}")
    
    def analyze(
        self,
        image_paths: List[str],
        file_path: str,
        cost_saving: bool = True
    ) -> Dict:
        """
        이미지 목록 분석
        
        Args:
            image_paths: 이미지 파일 경로 리스트
            file_path: 원본 문서 파일 경로 (컨텍스트용)
            cost_saving: True면 단순 이미지는 분석 스킵
        
        Returns:
            {
                'images': [
                    {
                        'path': str,
                        'type': 'chart' | 'diagram' | 'map' | 'other',
                        'analysis': {...},
                        'summary': str,
                        'confidence': float
                    }
                ],
                'total_cost': float,
                'api_calls': int
            }
        """
        logger.info(f"Starting vision analysis on {len(image_paths)} images")
        
        results = {
            'images': [],
            'total_cost': 0.0,
            'api_calls': 0
        }
        
        for image_path in image_paths:
            try:
                # 파일 확인
                if not os.path.exists(image_path):
                    logger.warning(f"Image file not found: {image_path}")
                    continue
                
                # 비용 절감 모드: 단순 이미지 스킵
                if cost_saving:
                    if self._is_simple_image(image_path):
                        logger.info(f"Skipping simple image (cost saving): {image_path}")
                        continue
                
                # 이미지 분석
                analysis = self._analyze_single_image(image_path, file_path)
                
                results['images'].append(analysis)
                results['api_calls'] += 1
                
                # 비용 계산 (gpt-4o vision: $0.01 per image)
                results['total_cost'] += 0.01
                
            except Exception as e:
                logger.error(f"Failed to analyze image {image_path}: {e}")
                continue
        
        logger.info(f"Vision analysis complete: {len(results['images'])} images analyzed")
        self.api_calls = results['api_calls']
        
        return results
    
    def _analyze_single_image(self, image_path: str, file_path: str) -> Dict:
        """
        단일 이미지 분석
        """
        logger.info(f"Analyzing image: {image_path}")
        
        # 이미지를 base64로 인코딩
        image_data = self._encode_image(image_path)
        
        # 이미지 타입 감지
        image_type = self._detect_image_type(image_path)
        
        # 분석 프롬프트 선택
        prompt = self._get_analysis_prompt(image_type, file_path)
        
        # API 호출
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": f"data:image/jpeg;base64,{image_data}"
                                }
                            },
                            {
                                "type": "text",
                                "text": prompt
                            }
                        ]
                    }
                ],
                temperature=self.temperature,
                max_tokens=1000
            )
            
            # 응답 파싱
            response_text = response.choices[0].message.content
            analysis = self._parse_analysis_response(response_text, image_type)
            
            return {
                'path': image_path,
                'type': image_type,
                'analysis': analysis,
                'summary': response_text,
                'confidence': analysis.get('confidence', 0.7)
            }
            
        except Exception as e:
            logger.error(f"API call failed for {image_path}: {e}")
            
            return {
                'path': image_path,
                'type': image_type,
                'analysis': {'error': str(e)},
                'summary': f"Failed to analyze: {str(e)}",
                'confidence': 0.0
            }
    
    def _encode_image(self, image_path: str) -> str:
        """
        이미지를 base64로 인코딩
        """
        try:
            # 이미지 최적화 (필요시)
            if PIL_AVAILABLE:
                image = Image.open(image_path)
                
                # 크기 제한 (2000x2000 이상이면 리사이징)
                max_size = 2000
                if max_size and (image.width > max_size or image.height > max_size):
                    image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
                    logger.info(f"Resized image for API: {image.size}")
                
                # PNG는 JPEG로 변환 (크기 절감)
                if image.format == 'PNG':
                    # 메모리에서 JPEG로 변환
                    import io
                    buffer = io.BytesIO()
                    # RGBA -> RGB
                    if image.mode == 'RGBA':
                        rgb_image = Image.new('RGB', image.size, (255, 255, 255))
                        rgb_image.paste(image, mask=image.split()[3])
                        rgb_image.save(buffer, format='JPEG', quality=85)
                    else:
                        image.save(buffer, format='JPEG', quality=85)
                    image_bytes = buffer.getvalue()
                else:
                    # 다른 형식도 JPEG로 변환해서 크기 절감
                    import io
                    buffer = io.BytesIO()
                    if image.mode == 'RGBA':
                        rgb_image = Image.new('RGB', image.size, (255, 255, 255))
                        rgb_image.paste(image, mask=image.split()[3])
                        rgb_image.save(buffer, format='JPEG', quality=85)
                    else:
                        image.save(buffer, format='JPEG', quality=85)
                    image_bytes = buffer.getvalue()
            else:
                with open(image_path, 'rb') as f:
                    image_bytes = f.read()
            
            return base64.b64encode(image_bytes).decode('utf-8')
            
        except Exception as e:
            logger.error(f"Failed to encode image: {e}")
            raise
    
    def _detect_image_type(self, image_path: str) -> str:
        """
        이미지 타입 감지 (파일명 기반 + 간단한 분석)
        """
        filename = Path(image_path).name.lower()
        
        # 파일명 힌트
        if 'chart' in filename or 'graph' in filename or 'bar' in filename:
            return 'chart'
        elif 'map' in filename or 'route' in filename or 'diagram' in filename:
            return 'map'
        elif 'diagram' in filename or 'flow' in filename:
            return 'diagram'
        else:
            return 'other'
    
    def _get_analysis_prompt(self, image_type: str, file_path: str) -> str:
        """
        이미지 타입에 맞는 분석 프롬프트 생성
        """
        base_prompt = "You are analyzing an image from a document. Provide a detailed analysis in JSON format."
        
        if image_type == 'chart':
            return f"""{base_prompt}

Please analyze this chart/graph and provide:
1. Chart type (bar, line, pie, scatter, etc.)
2. Title and axis labels
3. Key data points and trends
4. Main insights and conclusions
5. Any notable patterns or outliers

Respond in JSON format with keys: type, title, axes, data_points, insights, patterns
Provide confidence level (0-1) for your analysis."""
        
        elif image_type == 'map':
            return f"""{base_prompt}

Please analyze this map/route diagram and provide:
1. Map type (geographical, transit, network, etc.)
2. Main regions/locations shown
3. Key routes or connections
4. Legend information if present
5. Scale and coordinate system if relevant

Respond in JSON format with keys: type, locations, routes, legend, scale
Provide confidence level (0-1) for your analysis."""
        
        elif image_type == 'diagram':
            return f"""{base_prompt}

Please analyze this diagram and provide:
1. Diagram type (flowchart, UML, architecture, etc.)
2. Main components and their relationships
3. Data/control flow
4. Important hierarchies or connections
5. Purpose or what process it describes

Respond in JSON format with keys: type, components, relationships, flow, purpose
Provide confidence level (0-1) for your analysis."""
        
        else:
            return f"""{base_prompt}

Please analyze this image and provide:
1. What is shown in the image
2. Key elements and their relationships
3. Any text or annotations visible
4. Possible purpose or context
5. Important details or observations

Respond in JSON format with keys: description, elements, text, purpose, observations
Provide confidence level (0-1) for your analysis."""
    
    def _parse_analysis_response(self, response_text: str, image_type: str) -> Dict:
        """
        API 응답 파싱
        """
        try:
            # JSON 추출 시도
            import json
            
            # JSON 블록 찾기
            import re
            json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
            
            if json_match:
                try:
                    analysis = json.loads(json_match.group(0))
                    return analysis
                except json.JSONDecodeError:
                    pass
            
            # JSON이 아닌 경우 구조화된 딕셔너리로 변환
            return {
                'type': image_type,
                'raw_response': response_text,
                'confidence': 0.5
            }
            
        except Exception as e:
            logger.error(f"Failed to parse response: {e}")
            return {
                'type': image_type,
                'error': str(e),
                'confidence': 0.0
            }
    
    def _is_simple_image(self, image_path: str) -> bool:
        """
        간단한 이미지인지 판단 (비용 절감 모드)
        
        간단한 이미지: 텍스트, 간단한 도형 등
        복잡한 이미지: 차트, 지도, 사진 등
        """
        if not PIL_AVAILABLE:
            return False
        
        try:
            image = Image.open(image_path)
            
            # 크기 기반 (작은 이미지는 보통 간단함)
            if image.width < 200 or image.height < 200:
                logger.info(f"Image considered simple (small size): {image.size}")
                return True
            
            # 색상 수 기반 (적은 색상 = 간단함)
            if image.mode == 'P':  # 팔레트 이미지
                num_colors = len(image.palette.getdata()[1]) // 3
            else:
                # RGB 이미지의 색상 수 대략 계산
                num_colors = len(set(image.convert('RGB').getdata()))
            
            if num_colors < 50:
                logger.info(f"Image considered simple (few colors): {num_colors}")
                return True
            
            return False
            
        except Exception as e:
            logger.warning(f"Failed to check image simplicity: {e}")
            return False


class BatchVisionAnalyzer:
    """배치 처리용 Vision Analyzer"""
    
    def __init__(self, api_key: str, batch_size: int = 5):
        """
        Args:
            api_key: OpenAI API 키
            batch_size: 한 번에 처리할 이미지 수
        """
        self.analyzer = VisionAnalyzer(api_key)
        self.batch_size = batch_size
    
    def analyze_batch(self, image_paths: List[str]) -> Dict:
        """
        배치로 이미지 분석
        """
        all_results = {
            'images': [],
            'total_cost': 0.0,
            'api_calls': 0
        }
        
        for i in range(0, len(image_paths), self.batch_size):
            batch = image_paths[i:i + self.batch_size]
            logger.info(f"Processing batch {i // self.batch_size + 1}")
            
            batch_results = self.analyzer.analyze(batch)
            
            all_results['images'].extend(batch_results['images'])
            all_results['total_cost'] += batch_results['total_cost']
            all_results['api_calls'] += batch_results['api_calls']
        
        return all_results
