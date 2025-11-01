"""
테스트 및 사용 예제
Processors와 Analyzers 사용 방법
"""

# ============================================
# 1. Processor 테스트
# ============================================

def test_processors():
    """각 파일 형식별 프로세서 테스트"""
    
    from document_processor.processors import get_processor
    import os
    
    # 테스트 파일들 (실제 파일로 대체)
    test_files = {
        'sample.pdf': 'PDF',
        'sample.docx': 'Word',
        'sample.xlsx': 'Excel',
        'sample.pptx': 'PowerPoint',
        'sample.txt': 'Text'
    }
    
    for file_path, format_name in test_files.items():
        if not os.path.exists(file_path):
            print(f"⏭️  {format_name} 파일 없음: {file_path}")
            continue
        
        try:
            print(f"\n{'='*50}")
            print(f"📄 {format_name} 처리: {file_path}")
            print(f"{'='*50}")
            
            processor = get_processor(file_path)
            result = processor.process(file_path)
            
            # 결과 출력
            print(f"✅ 처리 완료!")
            print(f"   - 텍스트: {len(result['text'])} 문자")
            print(f"   - 표: {len(result['tables'])}개")
            print(f"   - 이미지: {len(result['images'])}개")
            print(f"   - 수식: {len(result['formulas'])}개")
            
            # 텍스트 샘플
            if result['text']:
                sample = result['text'][:100].replace('\n', ' ')
                print(f"   - 텍스트 샘플: {sample}...")
            
            # 표 샘플
            if result['tables']:
                print(f"   - 표 샘플: {result['tables'][0]['id']}")
            
            # 이미지 샘플
            if result['images']:
                print(f"   - 이미지: {result['images'][0]}")
            
        except Exception as e:
            print(f"❌ 오류: {e}")


# ============================================
# 2. PDF Processor 상세 테스트
# ============================================

def test_pdf_processor_detailed():
    """PDF 프로세서 상세 테스트"""
    
    from document_processor.processors.pdf_processor import PDFProcessor
    
    pdf_path = "sample.pdf"
    
    try:
        processor = PDFProcessor()
        result = processor.process(pdf_path)
        
        print("\n" + "="*50)
        print("📊 PDF 프로세서 상세 분석")
        print("="*50)
        
        # 텍스트 분석
        print(f"\n📝 텍스트:")
        print(f"   - 총 길이: {len(result['text'])} 문자")
        print(f"   - 페이지 수: {result['metadata'].get('total_pages', 'N/A')}")
        
        # 표 분석
        print(f"\n📋 표:")
        for i, table in enumerate(result['tables']):
            print(f"   - 표 {i+1}: {table['shape']} (행x열)")
            print(f"     ID: {table['id']}")
        
        # 이미지 분석
        print(f"\n🖼️ 이미지:")
        for i, img_path in enumerate(result['images'][:5]):
            print(f"   - 이미지 {i+1}: {img_path}")
        if len(result['images']) > 5:
            print(f"   ... 외 {len(result['images'])-5}개")
        
        # 수식 분석
        print(f"\n∑ 수식:")
        for i, formula in enumerate(result['formulas'][:3]):
            print(f"   - {formula}")
        if len(result['formulas']) > 3:
            print(f"   ... 외 {len(result['formulas'])-3}개")
        
    except FileNotFoundError:
        print(f"❌ 파일 없음: {pdf_path}")
    except Exception as e:
        print(f"❌ 오류: {e}")


# ============================================
# 3. Vision Analyzer 테스트
# ============================================

def test_vision_analyzer():
    """Vision Analyzer 테스트"""
    
    from document_processor.analyzers import VisionAnalyzer
    import os
    
    api_key = os.getenv('OPENAI_API_KEY')
    if not api_key:
        print("❌ OPENAI_API_KEY 환경 변수 설정 필요")
        return
    
    try:
        # 샘플 이미지 (실제 이미지로 대체)
        image_paths = [
            'temp/chart_000.png',
            'temp/diagram_001.png',
            'temp/map_002.png'
        ]
        
        # 존재하는 이미지만 필터
        image_paths = [p for p in image_paths if os.path.exists(p)]
        
        if not image_paths:
            print("⏭️  테스트 이미지 없음")
            return
        
        print("\n" + "="*50)
        print("🔍 Vision Analyzer 테스트")
        print("="*50)
        
        analyzer = VisionAnalyzer(api_key=api_key)
        results = analyzer.analyze(
            image_paths=image_paths,
            file_path="sample.pdf",
            cost_saving=True
        )
        
        print(f"✅ 분석 완료!")
        print(f"   - 분석된 이미지: {len(results['images'])}개")
        print(f"   - API 호출: {results['api_calls']}회")
        print(f"   - 예상 비용: ${results['total_cost']:.4f}")
        
        # 각 이미지 결과
        for i, img_result in enumerate(results['images']):
            print(f"\n   📷 이미지 {i+1}:")
            print(f"      경로: {img_result['path']}")
            print(f"      타입: {img_result['type']}")
            print(f"      신뢰도: {img_result['confidence']:.2%}")
            
    except Exception as e:
        print(f"❌ Vision Analyzer 오류: {e}")


# ============================================
# 4. Text Analyzer 테스트
# ============================================

def test_text_analyzer():
    """Text Analyzer 테스트"""
    
    from document_processor.analyzers import TextAnalyzer
    import os
    
    api_key = os.getenv('OPENAI_API_KEY')
    if not api_key:
        print("❌ OPENAI_API_KEY 환경 변수 설정 필요")
        return
    
    # 샘플 텍스트
    sample_text = """
    인공지능(AI)은 컴퓨터 과학의 한 분야로, 인간의 지능을 모방하는 기술이다.
    OpenAI는 샌프란시스코에 위치한 인공지능 연구 회사로, GPT 시리즈를 개발했다.
    GPT는 Generative Pre-trained Transformer의 약자로, 자연언어처리에 사용된다.
    
    GPT-4는 GPT-3의 후속 모델로, 더 높은 정확도와 이해도를 제공한다.
    OpenAI는 GPT를 API 형태로 제공하여, 개발자들이 이를 활용할 수 있다.
    """
    
    try:
        print("\n" + "="*50)
        print("📊 Text Analyzer 테스트")
        print("="*50)
        
        analyzer = TextAnalyzer(api_key=api_key)
        
        result = analyzer.analyze(
            intermediate_data={'text': sample_text},
            document_type='general'
        )
        
        print(f"✅ 분석 완료!")
        
        # 엔티티
        print(f"\n👤 엔티티 ({len(result['entities'])}개):")
        for entity in result['entities'][:5]:
            print(f"   - {entity['name']} ({entity['type']})")
            print(f"     신뢰도: {entity['confidence']:.2%}")
        
        # 관계
        print(f"\n🔗 관계 ({len(result['relations'])}개):")
        for rel in result['relations'][:5]:
            print(f"   - {rel['source']} --{rel['type']}--> {rel['target']}")
        
        # 요약
        print(f"\n📝 요약:")
        print(f"   {result['summary'][:150]}...")
        
        # 키워드
        print(f"\n🔑 핵심 키워드:")
        print(f"   {', '.join(result['keywords'][:10])}")
        
        # 비용
        print(f"\n💰 API 비용:")
        print(f"   - 호출 수: {result['api_calls']}")
        print(f"   - 예상 비용: ${result['cost']:.4f}")
        
    except Exception as e:
        print(f"❌ Text Analyzer 오류: {e}")


# ============================================
# 5. 전체 파이프라인 테스트
# ============================================

def test_full_pipeline():
    """전체 파이프라인 통합 테스트"""
    
    from document_processor import DocumentProcessor
    import os
    
    api_key = os.getenv('OPENAI_API_KEY')
    if not api_key:
        print("❌ OPENAI_API_KEY 환경 변수 설정 필요")
        return
    
    pdf_path = "sample.pdf"
    
    try:
        print("\n" + "="*50)
        print("🔄 전체 파이프라인 테스트")
        print("="*50)
        
        processor = DocumentProcessor(
            api_key=api_key,
            use_vision_api=True,
            use_text_api=True
        )
        
        def progress(percent, message):
            print(f"[{percent:3d}%] {message}")
        
        result = processor.process_file(
            pdf_path,
            output_dir='output',
            document_type='textbook',
            progress_callback=progress
        )
        
        if result['success']:
            print("\n✅ 처리 완료!")
            print(f"   - RAG 청크: {len(result['rag_chunks'])}개")
            print(f"   - 그래프 노드: {len(result['graph_database'].get('nodes', []))}개")
            print(f"   - API 비용: ${result['statistics'].get('api_cost', 0):.4f}")
        else:
            print(f"❌ 오류: {result.get('error', 'Unknown error')}")
        
    except Exception as e:
        print(f"❌ 파이프라인 오류: {e}")


# ============================================
# 6. 비용 분석 테스트
# ============================================

def test_cost_analysis():
    """API 비용 분석"""
    
    print("\n" + "="*50)
    print("💰 API 비용 분석")
    print("="*50)
    
    # gpt-4o (Vision) 가격: $0.01 per image
    # gpt-4o-mini (Text) 가격: ~$0.003 per call
    
    scenarios = {
        '작은 PDF (10페이지, 5이미지)': {
            'pages': 10,
            'images': 5,
            'text_calls': 1
        },
        '중간 PDF (50페이지, 20이미지)': {
            'pages': 50,
            'images': 20,
            'text_calls': 1
        },
        '큰 PDF (100페이지, 50이미지)': {
            'pages': 100,
            'images': 50,
            'text_calls': 2
        }
    }
    
    for scenario, specs in scenarios.items():
        # 비용 계산
        vision_cost = specs['images'] * 0.01  # gpt-4o
        text_cost = specs['text_calls'] * 0.003 * 4  # 4개 API 호출
        total_cost = vision_cost + text_cost
        
        print(f"\n📊 {scenario}:")
        print(f"   - Vision API: ${vision_cost:.4f} ({specs['images']} 이미지)")
        print(f"   - Text API: ${text_cost:.4f} ({specs['text_calls']} 문서)")
        print(f"   - 총 비용: ${total_cost:.4f}")


# ============================================
# 7. 에러 처리 테스트
# ============================================

def test_error_handling():
    """에러 처리 테스트"""
    
    from document_processor.processors import get_processor
    
    print("\n" + "="*50)
    print("🔍 에러 처리 테스트")
    print("="*50)
    
    # 테스트 1: 지원하지 않는 파일 형식
    try:
        print("\n1️⃣  지원하지 않는 파일 형식:")
        processor = get_processor("file.xyz")
    except ValueError as e:
        print(f"   ✅ 올바른 에러: {e}")
    
    # 테스트 2: 없는 파일
    try:
        print("\n2️⃣  존재하지 않는 파일:")
        processor = get_processor("nonexistent.pdf")
        result = processor.process("nonexistent.pdf")
    except FileNotFoundError as e:
        print(f"   ✅ 올바른 에러: {e}")
    
    # 테스트 3: API 키 없음
    print("\n3️⃣  API 키 없음:")
    from document_processor.analyzers import VisionAnalyzer
    try:
        analyzer = VisionAnalyzer(api_key="")
        # API 호출 시 에러 발생
    except Exception as e:
        print(f"   ⚠️  예상되는 동작")


# ============================================
# 메인
# ============================================

if __name__ == "__main__":
    import sys
    
    print("🚀 Document Processor 테스트 스위트")
    print("="*50)
    
    tests = [
        ("1. Processor 기본 테스트", test_processors),
        ("2. PDF Processor 상세 테스트", test_pdf_processor_detailed),
        ("3. Vision Analyzer 테스트", test_vision_analyzer),
        ("4. Text Analyzer 테스트", test_text_analyzer),
        ("5. 전체 파이프라인 테스트", test_full_pipeline),
        ("6. 비용 분석", test_cost_analysis),
        ("7. 에러 처리", test_error_handling),
    ]
    
    if len(sys.argv) > 1:
        # 특정 테스트 선택
        test_num = int(sys.argv[1])
        if 0 < test_num <= len(tests):
            name, func = tests[test_num - 1]
            print(f"\n실행: {name}")
            func()
    else:
        # 모든 테스트 실행
        for name, func in tests:
            try:
                print(f"\n📌 {name}")
                func()
            except Exception as e:
                print(f"❌ 테스트 오류: {e}")
        
        print("\n" + "="*50)
        print("✅ 테스트 완료!")
