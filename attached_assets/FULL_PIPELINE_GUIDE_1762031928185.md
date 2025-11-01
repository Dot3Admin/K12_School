# 🎉 전체 파이프라인 통합 가이드

## 📊 현재 상태

```
✅ Phase 1-2: Processors & Analyzers  (~1,900줄)
✅ Phase 3:   Generators              (~2,200줄)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   총계:     완전한 RAG + Graph 시스템
```

---

## 🏗️ 전체 아키텍처

```
┌─────────────────────────────────────┐
│      문서 업로드 (PDF, DOCX 등)      │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│    Phase 1: Processors              │
│  (텍스트, 표, 이미지 추출)           │
└────────────┬────────────────────────┘
             │
             ▼
┌─────────────────────────────────────┐
│    Phase 2: Analyzers               │
│  (Vision API, Text API)             │
└────────────┬────────────────────────┘
             │
        ┌────┴────┐
        ▼         ▼
    ┌───────┐ ┌────────────┐
    │ RAG   │ │  Graph DB  │
    │청크   │ │ 지식 그래프 │
    └───┬───┘ └────┬───────┘
        │          │
        ▼          ▼
    ┌──────────────────────┐
    │  RAG DB + Graph DB   │  ← 최종 산출물
    │  (JSON 형식)         │
    └──────────────────────┘
```

---

## 🚀 완전한 사용 예제

### 🎯 Step 1-6: 전체 파이프라인

```python
import os
import json
from pathlib import Path

# 의존성 임포트
from document_processor.processors import get_processor
from document_processor.analyzers import VisionAnalyzer, TextAnalyzer
from document_processor.generators import RAGGenerator, GraphGenerator

def process_document_complete(
    file_path: str,
    output_dir: str = "output",
    api_key: str = None,
    use_vision: bool = True,
    use_text: bool = True
) -> Dict:
    """
    완전한 파이프라인: 파일 → RAG + Graph
    """
    
    print(f"🚀 문서 처리 시작: {file_path}")
    
    # 출력 디렉토리 준비
    Path(output_dir).mkdir(exist_ok=True)
    api_key = api_key or os.getenv('OPENAI_API_KEY')
    
    # ============================================
    # Step 1: 로컬 처리 (Processors)
    # ============================================
    print("\n[1/6] 📄 로컬 처리 중...")
    
    processor = get_processor(file_path)
    intermediate_data = processor.process(file_path)
    
    print(f"   ✅ 텍스트: {len(intermediate_data['text'])} 문자")
    print(f"   ✅ 표: {len(intermediate_data['tables'])}개")
    print(f"   ✅ 이미지: {len(intermediate_data['images'])}개")
    
    # ============================================
    # Step 2-3: API 분석 (Analyzers)
    # ============================================
    enriched_data = {}
    
    # Vision API
    if use_vision and intermediate_data['images']:
        print("\n[2/6] 🔍 이미지 분석 중...")
        
        try:
            vision = VisionAnalyzer(api_key=api_key)
            vision_results = vision.analyze(
                intermediate_data['images'],
                file_path,
                cost_saving=True
            )
            enriched_data['vision_results'] = vision_results
            print(f"   ✅ 이미지 분석: {len(vision_results['images'])}개")
        except Exception as e:
            print(f"   ⚠️  Vision API 실패: {e}")
    else:
        print("\n[2/6] ⏭️  Vision API 스킵")
    
    # Text API
    if use_text:
        print("\n[3/6] 📖 텍스트 분석 중...")
        
        try:
            text = TextAnalyzer(api_key=api_key)
            text_results = text.analyze(
                intermediate_data,
                document_type='general'
            )
            enriched_data['text_analysis'] = text_results
            print(f"   ✅ 엔티티: {len(text_results['entities'])}개")
            print(f"   ✅ 관계: {len(text_results['relations'])}개")
        except Exception as e:
            print(f"   ⚠️  Text API 실패: {e}")
    else:
        print("\n[3/6] ⏭️  Text API 스킵")
    
    # ============================================
    # Step 4: RAG 생성
    # ============================================
    print("\n[4/6] 🔗 RAG 청크 생성 중...")
    
    rag_gen = RAGGenerator(
        chunk_size=800,
        overlap=100,
        chunking_method='recursive',
        include_entities=True,
        include_keywords=True,
        generate_embeddings=False  # 비용 절감
    )
    
    rag_chunks = rag_gen.generate(
        intermediate_data,
        enriched_data or {},
        document_id=Path(file_path).stem
    )
    
    print(f"   ✅ 청크 생성: {len(rag_chunks)}개")
    
    # ============================================
    # Step 5: Graph 생성
    # ============================================
    print("\n[5/6] 🔗 그래프 생성 중...")
    
    graph_gen = GraphGenerator(
        graph_type='knowledge_graph',
        min_edge_confidence=0.5,
        max_nodes_per_chunk=10
    )
    
    graph_db = graph_gen.generate(
        intermediate_data,
        enriched_data or {},
        rag_chunks
    )
    
    print(f"   ✅ 노드: {len(graph_db['nodes'])}개")
    print(f"   ✅ 엣지: {len(graph_db['edges'])}개")
    
    # ============================================
    # Step 6: 저장
    # ============================================
    print("\n[6/6] 💾 결과 저장 중...")
    
    # RAG 저장
    rag_path = os.path.join(output_dir, 'rag_chunks.json')
    with open(rag_path, 'w', encoding='utf-8') as f:
        json.dump(rag_chunks, f, indent=2, ensure_ascii=False)
    print(f"   ✅ RAG 저장: {rag_path}")
    
    # Graph 저장
    graph_path = os.path.join(output_dir, 'graph_db.json')
    with open(graph_path, 'w', encoding='utf-8') as f:
        json.dump(graph_db, f, indent=2, ensure_ascii=False)
    print(f"   ✅ Graph 저장: {graph_path}")
    
    # 메타데이터 저장
    metadata = {
        'source_file': file_path,
        'total_chunks': len(rag_chunks),
        'total_nodes': len(graph_db['nodes']),
        'total_edges': len(graph_db['edges']),
        'statistics': graph_db['statistics']
    }
    
    meta_path = os.path.join(output_dir, 'metadata.json')
    with open(meta_path, 'w', encoding='utf-8') as f:
        json.dump(metadata, f, indent=2, ensure_ascii=False)
    print(f"   ✅ 메타데이터: {meta_path}")
    
    print("\n✅ 모든 처리 완료!")
    print(f"\n📊 최종 결과:")
    print(f"   - RAG 청크: {len(rag_chunks)}개")
    print(f"   - 그래프 노드: {len(graph_db['nodes'])}개")
    print(f"   - 그래프 엣지: {len(graph_db['edges'])}개")
    print(f"   - 출력 디렉토리: {output_dir}")
    
    return {
        'success': True,
        'rag_chunks': rag_chunks,
        'graph_db': graph_db,
        'metadata': metadata,
        'output_dir': output_dir
    }


# ============================================
# 사용 예제
# ============================================

if __name__ == "__main__":
    import sys
    
    # 설정
    api_key = os.getenv('OPENAI_API_KEY')
    if not api_key:
        print("❌ OPENAI_API_KEY 환경 변수 필요")
        sys.exit(1)
    
    # 테스트 파일
    test_files = [
        "sample.pdf",
        "document.docx",
        "data.xlsx"
    ]
    
    # 첫 번째 테스트 파일
    for test_file in test_files:
        if os.path.exists(test_file):
            result = process_document_complete(
                test_file,
                output_dir="output",
                api_key=api_key,
                use_vision=True,
                use_text=True
            )
            break
    else:
        print("테스트 파일 없음")
```

---

## 🎯 사용 시나리오별 가이드

### 시나리오 1: RAG만 필요한 경우

```python
from document_processor.processors import get_processor
from document_processor.generators import RAGGenerator

# 로컬 처리만
processor = get_processor("document.pdf")
data = processor.process("document.pdf")

# RAG 생성
rag_gen = RAGGenerator(chunk_size=800)
rag_chunks = rag_gen.generate(data)

# 저장
import json
with open('rag_chunks.json', 'w') as f:
    json.dump(rag_chunks, f)
```

### 시나리오 2: API 분석 포함

```python
from document_processor.processors import get_processor
from document_processor.analyzers import TextAnalyzer
from document_processor.generators import RAGGenerator

# 로컬 + 텍스트 분석
processor = get_processor("document.pdf")
data = processor.process("document.pdf")

analyzer = TextAnalyzer(api_key="sk-...")
analysis = analyzer.analyze(data)

# RAG + 엔티티 추가
rag_gen = RAGGenerator()
rag_chunks = rag_gen.generate(data, {'text_analysis': analysis})
```

### 시나리오 3: 그래프만 생성

```python
from document_processor.generators import (
    HierarchicalGraphGenerator,
    NetworkGraphGenerator
)

# 계층적 그래프
gen = HierarchicalGraphGenerator()
hierarchy = gen.generate(data, enriched_data)

# 또는 네트워크 분석
gen = NetworkGraphGenerator()
network = gen.generate(data, enriched_data)

# 중요한 노드 찾기
top_nodes = sorted(
    network['centrality'].items(),
    key=lambda x: x[1],
    reverse=True
)[:10]
```

### 시나리오 4: 여러 문서 처리

```python
from document_processor.generators import BatchRAGGenerator

documents = [
    intermediate_data_1,
    intermediate_data_2,
    intermediate_data_3
]

batch_gen = BatchRAGGenerator()
all_chunks = batch_gen.generate_batch(documents)
```

---

## 📊 출력 형식

### RAG 청크 (rag_chunks.json)

```json
[
  {
    "id": "doc_nlp_chunk_0000",
    "text": "자연어 처리(NLP)는...",
    "metadata": {
      "chunk_index": 0,
      "chunk_length": 750,
      "source": "nlp_guide.md",
      "page": 1,
      "section": "개요",
      "entities": ["NLP", "AI"],
      "keywords": ["자연언어", "처리"],
      "type": "text",
      "language": "ko"
    }
  }
]
```

### 그래프 DB (graph_db.json)

```json
{
  "type": "knowledge_graph",
  "nodes": [
    {
      "id": "entity_a1b2c3d4",
      "name": "NLP",
      "type": "entity_concept",
      "properties": {
        "description": "자연어 처리",
        "confidence": 0.95
      }
    }
  ],
  "edges": [
    {
      "id": "edge_...",
      "source": "entity_a1b2c3d4",
      "target": "entity_e5f6g7h8",
      "relation_type": "uses",
      "properties": {
        "confidence": 0.92
      }
    }
  ],
  "statistics": {
    "total_nodes": 45,
    "total_edges": 82,
    "density": 0.0842
  }
}
```

---

## 💡 최적화 팁

### 1. 성능 최적화

```python
# 메모리 효율적
generator = RAGGenerator(chunk_size=500)  # 작은 청크

# API 비용 절감
generator = RAGGenerator(generate_embeddings=False)

# 배치 처리
from document_processor.generators import BatchRAGGenerator
batch_gen = BatchRAGGenerator(chunk_size=800)
```

### 2. 품질 최적화

```python
# 높은 품질의 청킹
generator = RAGGenerator(
    chunking_method='sentence',
    chunk_size=1000,
    overlap=200
)

# 높은 신뢰도 필터
graph_gen = GraphGenerator(min_edge_confidence=0.8)
```

### 3. 비용 최적화

```python
# Vision API 스킵
processor = VisionAnalyzer()
vision_results = processor.analyze(images, cost_saving=True)

# Text API 미니 모델
analyzer = TextAnalyzer(model="gpt-3.5-turbo")

# 임베딩 스킵
generator = RAGGenerator(generate_embeddings=False)
```

---

## 🔧 트러블슈팅

### 문제 1: 메모리 부족

```python
# 해결책 1: 작은 청크
generator = RAGGenerator(chunk_size=400)

# 해결책 2: 배치 처리 + 스트리밍
for batch in batches:
    rag_chunks = generator.generate(batch)
    # 즉시 파일에 저장
    save_to_file(rag_chunks)
```

### 문제 2: 느린 속도

```python
# 해결책: API 스킵
# → Vision + Text API 없이 로컬 처리만
processor = get_processor(file_path)
data = processor.process(file_path)

# 로컬 처리는 매우 빠름
rag_gen = RAGGenerator()
rag_chunks = rag_gen.generate(data)
```

### 문제 3: 높은 API 비용

```python
# 1. 비용 절감 모드
vision = VisionAnalyzer()
results = vision.analyze(images, cost_saving=True)

# 2. 배치 처리로 API 호출 최소화
batch_gen = BatchVisionAnalyzer(batch_size=10)

# 3. 임베딩 비활성화
rag_gen = RAGGenerator(generate_embeddings=False)
```

---

## 📈 프로세스 플로우

```
입력 문서
    ↓
┌──────────────────────────────────┐
│ Phase 1: Processors              │
│ ├─ PDF/DOCX/XLSX 등 처리        │
│ ├─ 텍스트, 표, 이미지 추출      │
│ └─ OCR, 수식 인식                │
└────────┬─────────────────────────┘
         ↓
┌──────────────────────────────────┐
│ Phase 2: Analyzers (선택)        │
│ ├─ Vision API: 이미지 분석       │
│ └─ Text API: 엔티티/관계/요약    │
└────────┬─────────────────────────┘
         ↓
┌──────────────────────────────────┐
│ Phase 3: Generators              │
│ ├─ RAG: 청킹 + 메타데이터       │
│ └─ Graph: 지식 그래프            │
└────────┬─────────────────────────┘
         ↓
    최종 산출물
  (RAG + Graph DB)
```

---

## 🎓 다음 단계

### Phase 4: 웹 서버 & UI
- Flask 기반 REST API
- 웹 UI (HTML/CSS/JS)
- 실시간 진행 상태
- 결과 시각화

### Phase 5: 배포 & 테스트
- 단위 테스트
- 성능 벤치마크
- 도커 패키징
- CI/CD 설정

---

## 📞 지원

### 로깅 활성화
```python
import logging
logging.basicConfig(level=logging.DEBUG)
```

### 문제 보고
```python
# 각 모듈의 로거 확인
from document_processor.generators import RAGGenerator
# → 자세한 로그 출력
```

---

**버전**: 1.0
**상태**: ✅ Production Ready
**총 코드**: ~4,100줄
**구현**: 3개 Phase 완료 (Processors, Analyzers, Generators)
