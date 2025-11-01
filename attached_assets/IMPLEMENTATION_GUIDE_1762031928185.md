# ✅ 구현 완료: Processors & Analyzers

## 📋 완성된 파일 목록

### 1️⃣ Processors (파일 형식별 처리) - 1,100+ 줄

```
processors/
├── __init__.py              ✅ 파일 형식별 라우팅 팩토리
├── pdf_processor.py         ✅ PDF 처리 (Marker, Camelot, PIL, pytesseract)
├── docx_processor.py        ✅ Word 문서 처리 (python-docx)
├── excel_processor.py       ✅ Excel 처리 (pandas, openpyxl)
├── pptx_processor.py        ✅ PowerPoint 처리 (python-pptx)
└── text_processor.py        ✅ 텍스트 파일 처리 (.txt, .md, .rst)
```

### 2️⃣ Analyzers (API 기반 분석) - 800+ 줄

```
analyzers/
├── __init__.py              ✅ 모듈 초기화
├── vision_analyzer.py       ✅ Vision API (차트, 지도, 다이어그램)
└── text_analyzer.py         ✅ Text API (엔티티, 관계, 요약, 키워드)
```

---

## 🎯 각 모듈 기능 요약

### PDF Processor
✅ **텍스트 추출**
- Marker: 고급 텍스트 + 수식 추출
- PyMuPDF: 폴백 방식

✅ **표 추출**
- Camelot: 격자 기반 표 인식

✅ **이미지 추출**
- PyMuPDF 또는 pdf2image로 페이지 이미지화
- 임시 폴더에 PNG/JPG로 저장

✅ **메타데이터**
- 페이지 수, 파일 정보, 암호화 여부 등

---

### DOCX Processor
✅ **텍스트 추출**
- 단락 구조 유지 (제목 레벨 반영)

✅ **표 추출**
- 테이블을 2D 배열로 변환

✅ **이미지 추출**
- 임베딩된 모든 이미지 추출

✅ **메타데이터**
- 문서 속성 (제목, 작성자, 생성일 등)

---

### Excel Processor
✅ **테이블 추출**
- pandas로 모든 시트 읽기
- 각 시트를 딕셔너리로 변환

✅ **수식 추출**
- openpyxl로 셀 수식 추출

✅ **이미지 추출**
- 임베딩된 차트 이미지 추출

✅ **메타데이터**
- 시트명, 데이터 유형, 모양 정보

---

### PowerPoint Processor
✅ **텍스트 추출**
- 슬라이드별 정렬 + 들여쓰기 반영

✅ **표 추출**
- 슬라이드 내 테이블 추출

✅ **이미지 추출**
- 슬라이드의 모든 그림 추출

✅ **메타데이터**
- 슬라이드 수, 프레젠테이션 속성

---

### Text Processor
✅ **마크다운 파싱**
- 테이블, 제목, LaTeX 수식 인식

✅ **RST 파싱**
- reStructuredText 테이블 감지

✅ **수식 추출**
- $...$, $$...$$, \[...\], LaTeX 환경 감지

✅ **메타데이터**
- 행 수, 단어 수, YAML 프론트매터 등

---

### Vision Analyzer
✅ **이미지 분석**
- 차트, 지도, 다이어그램 자동 분류
- OpenAI Vision API (gpt-4o) 사용

✅ **최적화 기능**
- 이미지 자동 리사이징 (최대 2000x2000)
- PNG → JPEG 변환 (비용 절감)
- 단순 이미지 자동 스킵 (비용 절감 모드)

✅ **배치 처리**
- BatchVisionAnalyzer로 대량 이미지 처리

✅ **비용 추적**
- API 호출 수, 예상 비용 계산

---

### Text Analyzer
✅ **엔티티 추출**
- Person, Organization, Location, Concept, Event, Product
- JSON 응답 형식

✅ **관계 추론**
- is_part_of, causes, created_by, related_to 등
- 신뢰도 점수 포함

✅ **요약 생성**
- 문서 유형별 맞춤 요약
- 핵심 포인트 추출

✅ **키워드 추출**
- 15-25개 핵심 단어/개념

✅ **구조 분석**
- 논리적 흐름, 계층구조 파악

---

## 📦 설치 방법

### 1단계: 의존성 설치

```bash
# PDF 처리
pip install marker-pdf pymupdf pdf2image

# Word 처리
pip install python-docx

# Excel 처리
pip install openpyxl pandas

# PowerPoint 처리
pip install python-pptx

# 이미지 처리
pip install Pillow

# API 호출
pip install openai

# 표 추출 (선택사항)
pip install camelot-py[cv] tabula-py

# OCR (선택사항)
pip install pytesseract

# Marker 추가 (선택사항)
pip install marker-pdf torch torchvision
```

또는 한 줄에:

```bash
pip install marker-pdf pymupdf pdf2image python-docx openpyxl pandas python-pptx Pillow openai pytesseract camelot-py torch torchvision
```

### 2단계: OpenAI API 키 설정

```bash
export OPENAI_API_KEY="sk-your-api-key"
```

---

## 💻 사용 방법

### 방법 1: Processor만 사용 (로컬 처리)

```python
from document_processor.processors import get_processor

# PDF 처리
processor = get_processor("document.pdf")
result = processor.process("document.pdf")

print(f"텍스트: {len(result['text'])} 문자")
print(f"표: {len(result['tables'])}개")
print(f"이미지: {len(result['images'])}개")
```

### 방법 2: Vision Analyzer 사용

```python
from document_processor.analyzers import VisionAnalyzer

analyzer = VisionAnalyzer(api_key="sk-your-api-key")

# 이미지 분석
results = analyzer.analyze(
    image_paths=["chart.png", "diagram.png"],
    file_path="document.pdf",
    cost_saving=True
)

for img_result in results['images']:
    print(f"이미지: {img_result['path']}")
    print(f"타입: {img_result['type']}")
    print(f"분석: {img_result['summary']}")

print(f"총 비용: ${results['total_cost']:.4f}")
```

### 방법 3: Text Analyzer 사용

```python
from document_processor.analyzers import TextAnalyzer

analyzer = TextAnalyzer(api_key="sk-your-api-key")

# 텍스트 분석
analysis = analyzer.analyze(
    intermediate_data={
        'text': '분석할 텍스트...',
        'tables': [],
        'images': []
    },
    document_type='textbook'
)

print(f"엔티티: {len(analysis['entities'])}개")
for entity in analysis['entities']:
    print(f"  - {entity['name']} ({entity['type']})")

print(f"\n관계: {len(analysis['relations'])}개")
for rel in analysis['relations']:
    print(f"  - {rel['source']} --{rel['type']}--> {rel['target']}")

print(f"\n요약: {analysis['summary']}")
print(f"\n핵심 단어: {', '.join(analysis['keywords'][:10])}")
```

### 방법 4: 전체 파이프라인 (document_processor.py와 함께)

```python
from document_processor import DocumentProcessor

processor = DocumentProcessor(api_key="sk-your-api-key")

result = processor.process_file(
    "document.pdf",
    output_dir="output",
    document_type="textbook"
)

if result['success']:
    print(f"✅ 처리 완료!")
    print(f"- RAG 청크: {len(result['rag_chunks'])}개")
    print(f"- 그래프 노드: {len(result['graph_database']['nodes'])}개")
    print(f"- API 비용: ${result['statistics']['api_cost']:.4f}")
```

---

## 🔧 설정 예시

### config.py 수정

```python
# PDF 처리
TEXT_EXTRACTION_METHOD = "marker"  # 또는 "pymupdf"
USE_MARKER = True

# OCR 설정
OCR_ENABLED = True
OCR_LANGUAGES = ['kor', 'eng']  # Tesseract 언어

# Vision API
USE_VISION_API = True
ANALYZE_CHARTS = True
ANALYZE_DIAGRAMS = True
ANALYZE_MAPS = True

# 비용 절감 모드
COST_SAVING_MODE = True
SIMPLE_IMAGE_THRESHOLD = 0.7
```

---

## 📊 출력 형식 예시

### Processor 출력

```python
{
    'text': '추출된 텍스트...',
    'tables': [
        {
            'id': 'table_000',
            'data': [['셀1', '셀2'], ...],
            'shape': (3, 2)
        }
    ],
    'images': ['temp/image_000.png', 'temp/image_001.png'],
    'formulas': ['$x^2 + y^2 = z^2$', ...],
    'metadata': {
        'file_size': 1024000,
        'total_pages': 10
    }
}
```

### Vision Analyzer 출력

```python
{
    'images': [
        {
            'path': 'temp/chart_000.png',
            'type': 'chart',
            'analysis': {
                'type': 'bar',
                'title': '2023 매출 현황',
                'insights': '분기별로 증가 추세'
            },
            'summary': '...',
            'confidence': 0.92
        }
    ],
    'total_cost': 0.01,
    'api_calls': 1
}
```

### Text Analyzer 출력

```python
{
    'entities': [
        {
            'name': 'OpenAI',
            'type': 'organization',
            'description': '인공지능 연구 회사',
            'confidence': 0.95
        }
    ],
    'relations': [
        {
            'source': 'OpenAI',
            'target': 'GPT',
            'type': 'created_by',
            'confidence': 0.98
        }
    ],
    'summary': '...',
    'keywords': ['AI', 'Machine Learning', ...],
    'structure': {
        'structure_type': 'hierarchical',
        'sections': ['서론', '본론', '결론']
    },
    'api_calls': 4,
    'cost': 0.012
}
```

---

## ⚙️ 고급 기능

### 배치 처리 (Vision)

```python
from document_processor.analyzers import BatchVisionAnalyzer

batch_analyzer = BatchVisionAnalyzer(
    api_key="sk-your-api-key",
    batch_size=5
)

results = batch_analyzer.analyze_batch(image_list)
```

### 비용 절감 모드

```python
# 단순 이미지 자동 스킵
analyzer = VisionAnalyzer(api_key="sk-...")
results = analyzer.analyze(
    image_paths=images,
    cost_saving=True  # 너비가 200 미만이거나 색상 50개 미만 스킵
)
```

### 문서 유형별 맞춤 분석

```python
# 교과서 분석
analysis = text_analyzer.analyze(data, document_type='textbook')

# 매뉴얼 분석
analysis = text_analyzer.analyze(data, document_type='manual')

# 지도 분석
analysis = text_analyzer.analyze(data, document_type='map')
```

---

## 🐛 에러 처리

```python
from document_processor.processors import get_processor

try:
    processor = get_processor("document.xyz")
    result = processor.process("document.xyz")
except ValueError as e:
    print(f"지원하지 않는 파일 형식: {e}")
except FileNotFoundError:
    print("파일을 찾을 수 없습니다")
except Exception as e:
    print(f"처리 오류: {e}")
```

---

## 📝 로깅 설정

```python
import logging

# 로거 설정
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

# 특정 모듈 로그 레벨
logging.getLogger('document_processor').setLevel(logging.DEBUG)
```

---

## 🎉 다음 단계

1. ✅ **Processors 구현** - 완료!
2. ✅ **Analyzers 구현** - 완료!
3. ⬜ **Generators 구현** - RAG/Graph DB 생성 (다음)
4. ⬜ **웹 서버 구현** - Flask 앱 (다음)
5. ⬜ **테스트 작성** - 단위/통합 테스트 (다음)

---

## 💡 팁

- **메모리 관리**: 대용량 PDF는 페이지별로 처리하기
- **비용 최적화**: 비용 절감 모드와 배치 처리 활용
- **에러 로깅**: 모든 분석기는 상세 로깅 포함
- **API 키 보안**: 환경 변수로 관리, 코드에 하드코딩 금지

---

## 📞 도움말

각 모듈의 `__doc__` 확인:
```python
from document_processor.processors import PDFProcessor
help(PDFProcessor.process)

from document_processor.analyzers import VisionAnalyzer
help(VisionAnalyzer.analyze)
```

---

**완성 일시**: 2025-11-01
**총 코드**: ~1,900줄
**지원 형식**: PDF, DOCX, XLSX, PPTX, TXT, MD, RST
**API**: OpenAI Vision (gpt-4o), Text (gpt-4o-mini)
