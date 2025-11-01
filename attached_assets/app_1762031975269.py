"""
웹서버 (Phase 4)
Flask 기반 REST API + 실시간 WebSocket

기능:
- 파일 업로드 처리
- 문서 처리 (Phase 1-3 호출)
- 실시간 진행상태 (WebSocket)
- 결과 다운로드
"""

import os
import json
import logging
from pathlib import Path
from datetime import datetime
from threading import Thread

from flask import Flask, render_template, request, jsonify, send_file
from flask_socketio import SocketIO, emit
from werkzeug.utils import secure_filename

# Document Processor 임포트
from document_processor.processors import get_processor
from document_processor.analyzers import VisionAnalyzer, TextAnalyzer
from document_processor.generators import RAGGenerator, GraphGenerator

# 로깅 설정
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Flask 앱 설정
app = Flask(__name__, template_folder='templates', static_folder='static')
app.config['SECRET_KEY'] = 'your-secret-key-change-in-production'
app.config['MAX_CONTENT_LENGTH'] = 500 * 1024 * 1024  # 500MB
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['OUTPUT_FOLDER'] = 'output'

# SocketIO 설정
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

# 디렉토리 생성
for folder in [app.config['UPLOAD_FOLDER'], app.config['OUTPUT_FOLDER'], 'temp']:
    os.makedirs(folder, exist_ok=True)

# 지원 파일 형식
ALLOWED_EXTENSIONS = {'pdf', 'docx', 'doc', 'xlsx', 'xls', 'csv', 'pptx', 'ppt', 'txt', 'md', 'rst'}

# 처리 상태 관리
processing_state = {
    'current_file': None,
    'status': 'idle',
    'progress': 0,
    'message': '',
    'results': None,
    'error': None
}


def allowed_file(filename):
    """파일 형식 확인"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def emit_progress(percent, message, status='processing'):
    """진행상태 실시간 전송"""
    processing_state['progress'] = percent
    processing_state['message'] = message
    processing_state['status'] = status
    
    socketio.emit('progress', {
        'percent': percent,
        'message': message,
        'status': status
    }, broadcast=True)
    
    logger.info(f"[{percent}%] {message}")


def process_document_thread(file_path, api_key, use_vision, use_text):
    """문서 처리 (별도 스레드에서 실행)"""
    try:
        emit_progress(0, "파일 검증 중...", 'processing')
        
        # ============================================
        # Step 1: 로컬 처리
        # ============================================
        emit_progress(10, "📄 로컬 처리 중 (텍스트/표/이미지 추출)...", 'processing')
        
        processor = get_processor(file_path)
        intermediate_data = processor.process(file_path)
        
        emit_progress(30, f"✅ 완료 (텍스트: {len(intermediate_data['text'])} 문자, "
                           f"표: {len(intermediate_data['tables'])}개, "
                           f"이미지: {len(intermediate_data['images'])}개)", 'processing')
        
        enriched_data = {}
        
        # ============================================
        # Step 2: Vision API (이미지 분석)
        # ============================================
        if use_vision and intermediate_data['images']:
            try:
                emit_progress(40, "🔍 Vision API로 이미지 분석 중...", 'processing')
                
                vision = VisionAnalyzer(api_key=api_key)
                vision_results = vision.analyze(
                    intermediate_data['images'],
                    file_path,
                    cost_saving=True
                )
                enriched_data['vision_results'] = vision_results
                
                emit_progress(50, f"✅ 이미지 분석 완료 ({len(vision_results['images'])}개)", 'processing')
            except Exception as e:
                logger.warning(f"Vision API 실패: {e}")
                emit_progress(50, f"⚠️  Vision API 스킵 ({str(e)[:50]})", 'processing')
        else:
            emit_progress(50, "⏭️  Vision API 스킵", 'processing')
        
        # ============================================
        # Step 3: Text API (텍스트 분석)
        # ============================================
        if use_text:
            try:
                emit_progress(60, "📖 Text API로 텍스트 분석 중...", 'processing')
                
                text_analyzer = TextAnalyzer(api_key=api_key)
                text_results = text_analyzer.analyze(
                    intermediate_data,
                    document_type='general'
                )
                enriched_data['text_analysis'] = text_results
                
                emit_progress(70, f"✅ 텍스트 분석 완료 (엔티티: {len(text_results['entities'])}개, "
                                   f"관계: {len(text_results['relations'])}개)", 'processing')
            except Exception as e:
                logger.warning(f"Text API 실패: {e}")
                emit_progress(70, f"⚠️  Text API 스킵 ({str(e)[:50]})", 'processing')
        else:
            emit_progress(70, "⏭️  Text API 스킵", 'processing')
        
        # ============================================
        # Step 4: RAG 생성
        # ============================================
        emit_progress(75, "🔗 RAG 청크 생성 중...", 'processing')
        
        rag_gen = RAGGenerator(
            chunk_size=800,
            overlap=100,
            chunking_method='recursive',
            include_entities=True,
            include_keywords=True,
            generate_embeddings=False
        )
        
        rag_chunks = rag_gen.generate(
            intermediate_data,
            enriched_data or {},
            document_id=Path(file_path).stem
        )
        
        emit_progress(85, f"✅ RAG 생성 완료 ({len(rag_chunks)}개 청크)", 'processing')
        
        # ============================================
        # Step 5: Graph 생성
        # ============================================
        emit_progress(90, "📊 그래프 생성 중...", 'processing')
        
        graph_gen = GraphGenerator(
            graph_type='knowledge_graph',
            min_edge_confidence=0.5
        )
        
        graph_db = graph_gen.generate(
            intermediate_data,
            enriched_data or {},
            rag_chunks
        )
        
        emit_progress(95, f"✅ 그래프 생성 완료 ({len(graph_db['nodes'])}개 노드, "
                           f"{len(graph_db['edges'])}개 엣지)", 'processing')
        
        # ============================================
        # Step 6: 결과 저장
        # ============================================
        emit_progress(98, "💾 결과 저장 중...", 'processing')
        
        output_dir = app.config['OUTPUT_FOLDER']
        
        # RAG 저장
        rag_path = os.path.join(output_dir, 'rag_chunks.json')
        with open(rag_path, 'w', encoding='utf-8') as f:
            json.dump(rag_chunks, f, indent=2, ensure_ascii=False)
        
        # Graph 저장
        graph_path = os.path.join(output_dir, 'graph_db.json')
        with open(graph_path, 'w', encoding='utf-8') as f:
            json.dump(graph_db, f, indent=2, ensure_ascii=False)
        
        # 메타데이터
        metadata = {
            'source_file': Path(file_path).name,
            'processed_at': datetime.now().isoformat(),
            'total_chunks': len(rag_chunks),
            'total_nodes': len(graph_db['nodes']),
            'total_edges': len(graph_db['edges']),
            'statistics': graph_db['statistics']
        }
        
        meta_path = os.path.join(output_dir, 'metadata.json')
        with open(meta_path, 'w', encoding='utf-8') as f:
            json.dump(metadata, f, indent=2, ensure_ascii=False)
        
        # 결과 저장
        processing_state['results'] = {
            'rag_chunks': len(rag_chunks),
            'graph_nodes': len(graph_db['nodes']),
            'graph_edges': len(graph_db['edges']),
            'metadata': metadata
        }
        
        emit_progress(100, "✅ 처리 완료!", 'completed')
        
        socketio.emit('result', {
            'success': True,
            'rag_chunks': len(rag_chunks),
            'graph_nodes': len(graph_db['nodes']),
            'graph_edges': len(graph_db['edges']),
            'metadata': metadata
        }, broadcast=True)
        
    except Exception as e:
        logger.error(f"처리 오류: {e}", exc_info=True)
        processing_state['error'] = str(e)
        processing_state['status'] = 'error'
        
        emit_progress(0, f"❌ 오류: {str(e)[:100]}", 'error')
        
        socketio.emit('error', {
            'message': str(e),
            'error': str(e)
        }, broadcast=True)


# ============================================
# Flask Routes
# ============================================

@app.route('/')
def index():
    """메인 페이지"""
    return render_template('index.html')


@app.route('/upload', methods=['POST'])
def upload_file():
    """파일 업로드"""
    try:
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': '파일이 없습니다'}), 400
        
        file = request.files['file']
        
        if file.filename == '':
            return jsonify({'success': False, 'error': '파일이 선택되지 않았습니다'}), 400
        
        if not allowed_file(file.filename):
            return jsonify({'success': False, 'error': f'지원하지 않는 파일 형식입니다. 지원: {", ".join(ALLOWED_EXTENSIONS)}'}), 400
        
        # 파일 저장
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        logger.info(f"파일 업로드: {filename}")
        
        return jsonify({
            'success': True,
            'filename': filename,
            'filepath': filepath,
            'size': os.path.getsize(filepath)
        })
    
    except Exception as e:
        logger.error(f"파일 업로드 오류: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/process', methods=['POST'])
def process():
    """문서 처리"""
    try:
        data = request.get_json()
        filename = data.get('filename')
        api_key = data.get('api_key')
        use_vision = data.get('use_vision', True)
        use_text = data.get('use_text', True)
        
        if not filename:
            return jsonify({'success': False, 'error': '파일명이 없습니다'}), 400
        
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        
        if not os.path.exists(filepath):
            return jsonify({'success': False, 'error': f'파일을 찾을 수 없습니다: {filepath}'}), 404
        
        # API 키 확인
        if (use_vision or use_text) and not api_key:
            return jsonify({'success': False, 'error': 'API 키가 필요합니다'}), 400
        
        # 상태 초기화
        processing_state['current_file'] = filename
        processing_state['status'] = 'processing'
        processing_state['progress'] = 0
        processing_state['error'] = None
        
        # 처리 시작 (별도 스레드)
        thread = Thread(
            target=process_document_thread,
            args=(filepath, api_key, use_vision, use_text),
            daemon=True
        )
        thread.start()
        
        return jsonify({'success': True, 'message': '처리 시작됨'})
    
    except Exception as e:
        logger.error(f"처리 오류: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/progress')
def progress():
    """진행상태 조회"""
    return jsonify({
        'current_file': processing_state['current_file'],
        'status': processing_state['status'],
        'progress': processing_state['progress'],
        'message': processing_state['message'],
        'error': processing_state['error']
    })


@app.route('/results')
def results():
    """처리 결과 조회"""
    if processing_state['results']:
        return jsonify({
            'success': True,
            'results': processing_state['results']
        })
    else:
        return jsonify({
            'success': False,
            'error': '처리된 결과가 없습니다'
        }), 404


@app.route('/download/<file_type>')
def download(file_type):
    """결과 다운로드"""
    try:
        output_dir = app.config['OUTPUT_FOLDER']
        
        if file_type == 'rag':
            file_path = os.path.join(output_dir, 'rag_chunks.json')
            filename = 'rag_chunks.json'
        elif file_type == 'graph':
            file_path = os.path.join(output_dir, 'graph_db.json')
            filename = 'graph_db.json'
        elif file_type == 'metadata':
            file_path = os.path.join(output_dir, 'metadata.json')
            filename = 'metadata.json'
        else:
            return jsonify({'error': '알 수 없는 파일 타입'}), 400
        
        if not os.path.exists(file_path):
            return jsonify({'error': '파일을 찾을 수 없습니다'}), 404
        
        return send_file(file_path, as_attachment=True, download_name=filename)
    
    except Exception as e:
        logger.error(f"다운로드 오류: {e}")
        return jsonify({'error': str(e)}), 500


@app.route('/health')
def health():
    """헬스 체크"""
    return jsonify({
        'status': 'ok',
        'timestamp': datetime.now().isoformat(),
        'current_state': {
            'file': processing_state['current_file'],
            'status': processing_state['status'],
            'progress': processing_state['progress']
        }
    })


# ============================================
# Error Handlers
# ============================================

@app.errorhandler(404)
def not_found(error):
    """404 오류"""
    return jsonify({'error': '페이지를 찾을 수 없습니다'}), 404


@app.errorhandler(500)
def server_error(error):
    """500 오류"""
    logger.error(f"서버 오류: {error}")
    return jsonify({'error': '서버 오류가 발생했습니다'}), 500


# ============================================
# Main
# ============================================

if __name__ == '__main__':
    import sys
    
    # 포트 설정
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5000
    
    print("\n" + "="*50)
    print("🚀 Document Processor 웹서버 시작")
    print("="*50)
    print(f"🌐 접속: http://localhost:{port}")
    print(f"📁 업로드: {app.config['UPLOAD_FOLDER']}")
    print(f"📁 출력: {app.config['OUTPUT_FOLDER']}")
    print("="*50 + "\n")
    
    # WebSocket 서버 시작
    socketio.run(
        app,
        host='0.0.0.0',
        port=port,
        debug=True,
        allow_unsafe_werkzeug=True
    )
