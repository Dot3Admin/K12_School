#!/usr/bin/env python3
"""
PPT/PPTX에서 embedded 이미지를 직접 추출하는 스크립트
"""
import sys
import json
from pathlib import Path
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from PIL import Image
import io

def extract_images_from_pptx(pptx_path, output_dir):
    """
    PPTX에서 모든 이미지를 추출하고 메타데이터 반환
    
    Args:
        pptx_path: PPTX 파일 경로
        output_dir: 이미지 저장 디렉토리
    
    Returns:
        list: [{slide, image_index, path, caption, width, height}, ...]
    """
    try:
        prs = Presentation(pptx_path)
        extracted_images = []
        image_counter = 0
        
        for slide_num, slide in enumerate(prs.slides):
            slide_images = []
            
            for shape_idx, shape in enumerate(slide.shapes):
                try:
                    # 이미지 shape인지 확인
                    if shape.shape_type == MSO_SHAPE_TYPE.PICTURE:
                        # 이미지 데이터 추출
                        image = shape.image
                        image_bytes = image.blob
                        
                        # PIL로 이미지 로드
                        pil_image = Image.open(io.BytesIO(image_bytes))
                        
                        # 너무 작은 이미지는 무시 (아이콘, 로고 등)
                        if pil_image.width < 100 or pil_image.height < 100:
                            continue
                        
                        # 확장자 결정
                        image_ext = image.ext
                        if not image_ext:
                            image_ext = "png"
                        
                        # 캡션 찾기 (슬라이드에서 텍스트 박스 검색)
                        caption = ""
                        image_left = shape.left
                        image_top = shape.top
                        image_width = shape.width
                        image_height = shape.height
                        
                        # 이미지 주변의 텍스트 박스 찾기
                        for text_shape in slide.shapes:
                            if text_shape.has_text_frame:
                                text_left = text_shape.left
                                text_top = text_shape.top
                                
                                # 이미지 바로 아래나 위에 있는 텍스트
                                is_below = (text_top > image_top + image_height and 
                                           text_top < image_top + image_height + 500000)  # EMU units
                                is_above = (text_top + text_shape.height < image_top and
                                           text_top + text_shape.height > image_top - 500000)
                                
                                if is_below or is_above:
                                    text_content = text_shape.text.strip()
                                    if text_content and len(text_content) < 200:  # 캡션은 보통 짧음
                                        caption += " " + text_content
                        
                        caption = caption.strip()
                        
                        # 이미지 저장
                        image_filename = f"img_{image_counter:03d}_slide{slide_num+1}_{shape_idx}.{image_ext}"
                        image_path = Path(output_dir) / image_filename
                        
                        with open(image_path, "wb") as img_file:
                            img_file.write(image_bytes)
                        
                        extracted_images.append({
                            "slide": slide_num + 1,
                            "image_index": shape_idx,
                            "path": str(image_path),
                            "caption": caption,
                            "width": pil_image.width,
                            "height": pil_image.height
                        })
                        
                        image_counter += 1
                        
                except Exception as e:
                    print(f"Error extracting image from slide {slide_num}, shape {shape_idx}: {e}", file=sys.stderr)
                    continue
        
        return extracted_images
        
    except Exception as e:
        print(f"Error processing PPTX: {e}", file=sys.stderr)
        return []


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(json.dumps({"error": "Usage: extract_images_from_pptx.py <pptx_path> <output_dir>"}))
        sys.exit(1)
    
    pptx_path = sys.argv[1]
    output_dir = sys.argv[2]
    
    # 출력 디렉토리 생성
    Path(output_dir).mkdir(parents=True, exist_ok=True)
    
    # 이미지 추출
    images = extract_images_from_pptx(pptx_path, output_dir)
    
    # 결과 출력
    print(json.dumps({
        "success": True,
        "images": images,
        "total": len(images)
    }))
