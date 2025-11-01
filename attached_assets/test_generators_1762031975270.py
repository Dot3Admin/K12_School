"""
테스트 및 사용 예제
Generators 사용 방법
"""

# ============================================
# 1. Chunking Strategies 테스트
# ============================================

def test_chunking_strategies():
    """다양한 청킹 전략 테스트"""
    
    from document_processor.generators import ChunkingFactory
    
    sample_text = """
    # 머신러닝 개요
    
    머신러닝은 인공지능의 한 분야입니다. 
    컴퓨터가 데이터로부터 학습하는 능력을 갖추도록 합니다.
    
    ## 지도 학습
    
    지도 학습은 레이블이 있는 데이터를 사용합니다.
    - 분류: 카테고리 예측
    - 회귀: 연속값 예측
    
    ## 비지도 학습
    
    비지도 학습은 레이블 없이 패턴을 찾습니다.
    - 클러스터링: 유사 항목 그룹화
    - 차원 축소: 피처 선택
    """
    
    print("\n" + "="*50)
    print("🔄 청킹 전략 테스트")
    print("="*50)
    
    strategies = ['recursive', 'sentence', 'topic', 'sliding_window']
    
    for strategy in strategies:
        try:
            print(f"\n📌 {strategy.upper()} 청킹:")
            
            chunks = ChunkingFactory.chunk_text(
                sample_text,
                chunk_size=200,
                overlap=50,
                method=strategy
            )
            
            print(f"   - 청크 수: {len(chunks)}")
            print(f"   - 첫 청크: {chunks[0][:80]}..." if chunks else "   - 청크 없음")
            
        except Exception as e:
            print(f"   ❌ 오류: {e}")


# ============================================
# 2. RAG Generator 테스트
# ============================================

def test_rag_generator():
    """RAG Generator 테스트"""
    
    from document_processor.generators import RAGGenerator
    
    # 샘플 intermediate_data
    intermediate_data = {
        'text': """
        자연어 처리(NLP)는 인공지능과 언어학의 교차점입니다.
        
        NLP의 주요 작업:
        1. 토크나이제이션: 텍스트를 단어로 분할
        2. POS 태깅: 각 단어의 품사 태그
        3. 파싱: 문장 구조 분석
        
        현대 NLP:
        - Transformer 모델 사용
        - BERT, GPT 등의 사전학습 모델
        - 전이 학습 활용
        """,
        'tables': [],
        'images': [],
        'metadata': {
            'file_name': 'nlp_guide.md',
            'total_pages': 5
        }
    }
    
    # 샘플 enriched_data (API 분석)
    enriched_data = {
        'text_analysis': {
            'entities': [
                {'name': 'NLP', 'type': 'concept', 'description': '자연어 처리'},
                {'name': 'BERT', 'type': 'product', 'description': 'Google AI 모델'},
                {'name': 'GPT', 'type': 'product', 'description': 'OpenAI 모델'},
                {'name': 'Transformer', 'type': 'concept', 'description': '신경망 아키텍처'}
            ],
            'relations': [
                {'source': 'NLP', 'target': 'Transformer', 'type': 'uses', 'confidence': 0.95},
                {'source': 'BERT', 'target': 'Transformer', 'type': 'based_on', 'confidence': 0.98},
                {'source': 'GPT', 'target': 'Transformer', 'type': 'based_on', 'confidence': 0.98}
            ]
        }
    }
    
    try:
        print("\n" + "="*50)
        print("📊 RAG Generator 테스트")
        print("="*50)
        
        generator = RAGGenerator(
            chunk_size=300,
            overlap=100,
            chunking_method='sentence',
            include_entities=True,
            include_keywords=True
        )
        
        rag_chunks = generator.generate(
            intermediate_data,
            enriched_data,
            document_id="doc_nlp_001"
        )
        
        print(f"\n✅ 생성 완료!")
        print(f"   - 총 청크: {len(rag_chunks)}개")
        
        # 첫 청크 정보 출력
        if rag_chunks:
            chunk = rag_chunks[0]
            print(f"\n📋 첫 청크:")
            print(f"   - ID: {chunk['id']}")
            print(f"   - 길이: {chunk['metadata']['chunk_length']} 문자")
            print(f"   - 타입: {chunk['metadata']['type']}")
            print(f"   - 엔티티: {chunk['metadata'].get('entities', [])}")
            print(f"   - 키워드: {chunk['metadata'].get('keywords', [])}")
            print(f"   - 텍스트: {chunk['text'][:100]}...")
        
    except Exception as e:
        print(f"❌ 오류: {e}")
        import traceback
        traceback.print_exc()


# ============================================
# 3. Graph Generator 테스트
# ============================================

def test_graph_generator():
    """Graph Generator 테스트"""
    
    from document_processor.generators import GraphGenerator
    
    # 샘플 데이터
    intermediate_data = {
        'text': '...',
        'tables': [
            {
                'id': 'table_000',
                'sheet_name': '기업 정보',
                'data': [
                    {'company': '삼성', 'industry': '전자'},
                    {'company': 'LG', 'industry': '전자'},
                    {'company': 'SK', 'industry': '화학'}
                ],
                'shape': (3, 2)
            }
        ],
        'metadata': {}
    }
    
    enriched_data = {
        'text_analysis': {
            'entities': [
                {'name': '삼성', 'type': 'organization', 'confidence': 0.95},
                {'name': 'AI', 'type': 'concept', 'confidence': 0.90},
                {'name': '전자', 'type': 'concept', 'confidence': 0.85}
            ],
            'relations': [
                {
                    'source': '삼성',
                    'target': 'AI',
                    'type': 'develops',
                    'confidence': 0.92
                },
                {
                    'source': '삼성',
                    'target': '전자',
                    'type': 'industry',
                    'confidence': 0.98
                }
            ]
        }
    }
    
    try:
        print("\n" + "="*50)
        print("🔗 Graph Generator 테스트")
        print("="*50)
        
        generator = GraphGenerator(
            graph_type='knowledge_graph',
            min_edge_confidence=0.5
        )
        
        graph_data = generator.generate(
            intermediate_data,
            enriched_data,
            rag_chunks=[]
        )
        
        print(f"\n✅ 생성 완료!")
        print(f"   - 총 노드: {len(graph_data['nodes'])}개")
        print(f"   - 총 엣지: {len(graph_data['edges'])}개")
        
        # 통계
        stats = graph_data['statistics']
        print(f"\n📊 통계:")
        print(f"   - 노드 타입: {stats['node_types']}")
        print(f"   - 관계 타입: {stats['relation_types']}")
        print(f"   - 그래프 밀도: {stats['density']}")
        
        # 노드 샘플
        if graph_data['nodes']:
            node = graph_data['nodes'][0]
            print(f"\n📍 노드 샘플:")
            print(f"   - ID: {node['id']}")
            print(f"   - 이름: {node['name']}")
            print(f"   - 타입: {node['type']}")
        
        # 엣지 샘플
        if graph_data['edges']:
            edge = graph_data['edges'][0]
            print(f"\n🔗 엣지 샘플:")
            print(f"   - {edge['source']} --{edge['relation_type']}--> {edge['target']}")
            print(f"   - 신뢰도: {edge['properties'].get('confidence', 'N/A')}")
        
    except Exception as e:
        print(f"❌ 오류: {e}")
        import traceback
        traceback.print_exc()


# ============================================
# 4. 계층적 그래프 생성 테스트
# ============================================

def test_hierarchical_graph():
    """계층적 그래프 생성 테스트"""
    
    from document_processor.generators import HierarchicalGraphGenerator
    
    print("\n" + "="*50)
    print("📈 계층적 그래프 생성")
    print("="*50)
    
    try:
        generator = HierarchicalGraphGenerator(min_edge_confidence=0.5)
        
        intermediate_data = {'text': '...', 'tables': [], 'metadata': {}}
        enriched_data = {
            'text_analysis': {
                'entities': [
                    {'name': '회사', 'type': 'organization', 'confidence': 0.9},
                    {'name': '부서', 'type': 'organization', 'confidence': 0.85},
                    {'name': '팀', 'type': 'organization', 'confidence': 0.8}
                ],
                'relations': [
                    {'source': '회사', 'target': '부서', 'type': 'contains', 'confidence': 0.95},
                    {'source': '부서', 'target': '팀', 'type': 'contains', 'confidence': 0.9}
                ]
            }
        }
        
        graph_data = generator.generate(intermediate_data, enriched_data)
        
        print(f"✅ 계층적 그래프 생성 완료!")
        print(f"   - 노드: {len(graph_data['nodes'])}")
        print(f"   - 엣지: {len(graph_data['edges'])}")
        print(f"   - 계층 정보: {len(graph_data.get('hierarchy', {}))}")
        
    except Exception as e:
        print(f"❌ 오류: {e}")


# ============================================
# 5. 네트워크 그래프 생성 테스트
# ============================================

def test_network_graph():
    """네트워크 그래프 생성 테스트"""
    
    from document_processor.generators import NetworkGraphGenerator
    
    print("\n" + "="*50)
    print("🌐 네트워크 그래프 생성")
    print("="*50)
    
    try:
        generator = NetworkGraphGenerator(min_edge_confidence=0.5)
        
        intermediate_data = {'text': '...', 'tables': [], 'metadata': {}}
        enriched_data = {
            'text_analysis': {
                'entities': [
                    {'name': 'A', 'type': 'concept', 'confidence': 0.9},
                    {'name': 'B', 'type': 'concept', 'confidence': 0.9},
                    {'name': 'C', 'type': 'concept', 'confidence': 0.9},
                    {'name': 'D', 'type': 'concept', 'confidence': 0.9}
                ],
                'relations': [
                    {'source': 'A', 'target': 'B', 'type': 'related', 'confidence': 0.8},
                    {'source': 'B', 'target': 'C', 'type': 'related', 'confidence': 0.8},
                    {'source': 'C', 'target': 'D', 'type': 'related', 'confidence': 0.8},
                    {'source': 'D', 'target': 'A', 'type': 'related', 'confidence': 0.8}
                ]
            }
        }
        
        graph_data = generator.generate(intermediate_data, enriched_data)
        
        print(f"✅ 네트워크 그래프 생성 완료!")
        print(f"   - 노드: {len(graph_data['nodes'])}")
        print(f"   - 엣지: {len(graph_data['edges'])}")
        print(f"   - 중심성: {len(graph_data.get('centrality', {}))}")
        print(f"   - 커뮤니티: {len(graph_data.get('communities', []))}개")
        
    except Exception as e:
        print(f"❌ 오류: {e}")


# ============================================
# 6. 전체 파이프라인 테스트
# ============================================

def test_full_pipeline():
    """RAG + Graph 전체 파이프라인"""
    
    from document_processor.generators import RAGGenerator, GraphGenerator
    
    print("\n" + "="*50)
    print("🔄 전체 파이프라인 (RAG + Graph)")
    print("="*50)
    
    # 샘플 데이터
    intermediate_data = {
        'text': """
        Python은 강력한 프로그래밍 언어입니다.
        Django는 Python 웹 프레임워크입니다.
        Flask는 가벼운 웹 프레임워크입니다.
        
        Django 특징:
        - ORM 기능
        - 관리자 패널
        - 권한 관리
        
        Flask 특징:
        - 최소한의 기능
        - 확장성
        - 마이크로프레임워크
        """,
        'tables': [],
        'images': [],
        'metadata': {
            'file_name': 'python_frameworks.txt',
            'total_pages': 1
        }
    }
    
    enriched_data = {
        'text_analysis': {
            'entities': [
                {'name': 'Python', 'type': 'product', 'confidence': 0.95},
                {'name': 'Django', 'type': 'product', 'confidence': 0.92},
                {'name': 'Flask', 'type': 'product', 'confidence': 0.90},
                {'name': 'ORM', 'type': 'concept', 'confidence': 0.85}
            ],
            'relations': [
                {'source': 'Django', 'target': 'Python', 'type': 'built_with', 'confidence': 0.95},
                {'source': 'Flask', 'target': 'Python', 'type': 'built_with', 'confidence': 0.95},
                {'source': 'Django', 'target': 'ORM', 'type': 'includes', 'confidence': 0.90}
            ]
        }
    }
    
    try:
        # Step 1: RAG 생성
        print("\n1️⃣  RAG 청크 생성...")
        rag_gen = RAGGenerator(chunk_size=250, overlap=50)
        rag_chunks = rag_gen.generate(intermediate_data, enriched_data)
        print(f"   ✅ {len(rag_chunks)}개 청크 생성")
        
        # Step 2: Graph 생성
        print("\n2️⃣  그래프 생성...")
        graph_gen = GraphGenerator()
        graph_data = graph_gen.generate(
            intermediate_data,
            enriched_data,
            rag_chunks
        )
        print(f"   ✅ {len(graph_data['nodes'])}개 노드, {len(graph_data['edges'])}개 엣지")
        
        # Step 3: 결과 요약
        print("\n📊 결과 요약:")
        print(f"   - RAG 청크: {len(rag_chunks)}개")
        print(f"   - 그래프 노드: {len(graph_data['nodes'])}개")
        print(f"   - 그래프 엣지: {len(graph_data['edges'])}개")
        print(f"   - 노드 타입: {graph_data['statistics']['node_types']}")
        print(f"   - 관계 타입: {graph_data['statistics']['relation_types']}")
        
    except Exception as e:
        print(f"❌ 오류: {e}")
        import traceback
        traceback.print_exc()


# ============================================
# 메인
# ============================================

if __name__ == "__main__":
    import sys
    
    print("🚀 Generator 테스트 스위트")
    print("="*50)
    
    tests = [
        ("1. Chunking Strategies", test_chunking_strategies),
        ("2. RAG Generator", test_rag_generator),
        ("3. Graph Generator", test_graph_generator),
        ("4. 계층적 그래프", test_hierarchical_graph),
        ("5. 네트워크 그래프", test_network_graph),
        ("6. 전체 파이프라인", test_full_pipeline),
    ]
    
    if len(sys.argv) > 1:
        test_num = int(sys.argv[1])
        if 0 < test_num <= len(tests):
            name, func = tests[test_num - 1]
            print(f"\n실행: {name}")
            func()
    else:
        for name, func in tests:
            try:
                print(f"\n📌 {name}")
                func()
            except Exception as e:
                print(f"❌ 테스트 오류: {e}")
        
        print("\n" + "="*50)
        print("✅ 테스트 완료!")
