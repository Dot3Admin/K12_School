"""
Graph Generator
엔티티와 관계를 기반으로 지식 그래프 생성

기능:
- 엔티티를 노드로 변환
- 관계를 엣지로 변환
- 그래프 유형 (knowledge graph, hierarchy, network)
- 신뢰도 필터링
- 계층구조 유지
- JSON 형식 출력
"""

import logging
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, asdict

logger = logging.getLogger(__name__)


@dataclass
class Node:
    """그래프 노드"""
    id: str
    name: str
    type: str
    properties: Dict[str, Any]
    
    def to_dict(self) -> Dict:
        return {
            'id': self.id,
            'name': self.name,
            'type': self.type,
            'properties': self.properties
        }


@dataclass
class Edge:
    """그래프 엣지"""
    id: str
    source: str
    target: str
    relation_type: str
    properties: Dict[str, Any]
    
    def to_dict(self) -> Dict:
        return {
            'id': self.id,
            'source': self.source,
            'target': self.target,
            'relation_type': self.relation_type,
            'properties': self.properties
        }


class GraphGenerator:
    """
    지식 그래프 생성기
    
    입력: 로컬 처리 + API 분석 결과
    출력: 그래프 DB (노드 + 엣지)
    """
    
    def __init__(
        self,
        graph_type: str = 'knowledge_graph',  # knowledge_graph, hierarchy, network
        min_edge_confidence: float = 0.5,
        max_nodes_per_chunk: int = 10,
        include_chunk_nodes: bool = True
    ):
        """
        초기화
        
        Args:
            graph_type: 그래프 유형
            min_edge_confidence: 엣지 신뢰도 최소값
            max_nodes_per_chunk: 청크당 최대 노드 수
            include_chunk_nodes: 청크를 노드로 포함할지 여부
        """
        self.graph_type = graph_type
        self.min_edge_confidence = min_edge_confidence
        self.max_nodes_per_chunk = max_nodes_per_chunk
        self.include_chunk_nodes = include_chunk_nodes
        
        self.nodes: Dict[str, Node] = {}
        self.edges: Dict[str, Edge] = {}
        self.node_counter = 0
        self.edge_counter = 0
        
        logger.info(f"Graph Generator initialized: type={graph_type}")
    
    def generate(
        self,
        intermediate_data: Dict,
        enriched_data: Dict = None,
        rag_chunks: List[Dict] = None
    ) -> Dict[str, Any]:
        """
        지식 그래프 생성
        
        Args:
            intermediate_data: 로컬 처리 결과
            enriched_data: API 분석 결과 (엔티티, 관계)
            rag_chunks: RAG 청크 (컨텍스트용)
        
        Returns:
            그래프 DB (노드 + 엣지 + 메타데이터)
        """
        logger.info("Generating knowledge graph")
        
        self.nodes = {}
        self.edges = {}
        self.node_counter = 0
        self.edge_counter = 0
        
        # Step 1: 엔티티 노드 생성
        if enriched_data and enriched_data.get('text_analysis'):
            entities = enriched_data['text_analysis'].get('entities', [])
            self._create_entity_nodes(entities)
        
        # Step 2: 관계 엣지 생성
        if enriched_data and enriched_data.get('text_analysis'):
            relations = enriched_data['text_analysis'].get('relations', [])
            self._create_relation_edges(relations)
        
        # Step 3: 청크 노드 생성 (선택)
        if self.include_chunk_nodes and rag_chunks:
            self._create_chunk_nodes(rag_chunks)
        
        # Step 4: 표 데이터 노드/엣지 (선택)
        tables = intermediate_data.get('tables', [])
        if tables:
            self._create_table_nodes(tables)
        
        # Step 5: 그래프 구성
        graph_data = self._construct_graph()
        
        logger.info(f"Generated graph: {len(self.nodes)} nodes, {len(self.edges)} edges")
        
        return graph_data
    
    def _create_entity_nodes(self, entities: List[Dict]):
        """엔티티를 노드로 변환"""
        logger.info(f"Creating {len(entities)} entity nodes")
        
        for entity in entities:
            if not entity.get('name'):
                continue
            
            node_id = self._generate_node_id('entity', entity['name'])
            
            # 중복 확인
            if node_id in self.nodes:
                continue
            
            node = Node(
                id=node_id,
                name=entity['name'],
                type=f"entity_{entity.get('type', 'unknown')}",
                properties={
                    'description': entity.get('description', ''),
                    'confidence': entity.get('confidence', 0.7),
                    'aliases': entity.get('aliases', [])
                }
            )
            
            self.nodes[node_id] = node
    
    def _create_relation_edges(self, relations: List[Dict]):
        """관계를 엣지로 변환"""
        logger.info(f"Creating {len(relations)} relation edges")
        
        for relation in relations:
            # 신뢰도 필터링
            if relation.get('confidence', 0) < self.min_edge_confidence:
                continue
            
            source = relation.get('source')
            target = relation.get('target')
            rel_type = relation.get('type', 'related_to')
            
            if not source or not target:
                continue
            
            # 노드 ID 생성
            source_id = self._generate_node_id('entity', source)
            target_id = self._generate_node_id('entity', target)
            
            # 소스/타겟 노드 생성 (없으면)
            if source_id not in self.nodes:
                self.nodes[source_id] = Node(
                    id=source_id,
                    name=source,
                    type='entity_concept',
                    properties={'confidence': 0.5}
                )
            
            if target_id not in self.nodes:
                self.nodes[target_id] = Node(
                    id=target_id,
                    name=target,
                    type='entity_concept',
                    properties={'confidence': 0.5}
                )
            
            # 엣지 생성
            edge_id = self._generate_edge_id(source_id, target_id, rel_type)
            
            edge = Edge(
                id=edge_id,
                source=source_id,
                target=target_id,
                relation_type=rel_type,
                properties={
                    'description': relation.get('description', ''),
                    'confidence': relation.get('confidence', 0.7)
                }
            )
            
            self.edges[edge_id] = edge
    
    def _create_chunk_nodes(self, rag_chunks: List[Dict]):
        """RAG 청크를 노드로 생성"""
        logger.info(f"Creating chunk nodes from {len(rag_chunks)} RAG chunks")
        
        for chunk in rag_chunks:
            chunk_id = chunk.get('id', '')
            if not chunk_id:
                continue
            
            # 청크당 최대 노드 수 제한
            chunk_entities = chunk.get('metadata', {}).get('entities', [])
            chunk_entities = chunk_entities[:self.max_nodes_per_chunk]
            
            # 청크 노드 생성
            node = Node(
                id=chunk_id,
                name=f"Chunk {chunk_id[-4:]}",
                type='chunk',
                properties={
                    'length': len(chunk.get('text', '')),
                    'section': chunk.get('metadata', {}).get('section', ''),
                    'page': chunk.get('metadata', {}).get('page', 0),
                    'keywords': chunk.get('metadata', {}).get('keywords', [])
                }
            )
            
            self.nodes[chunk_id] = node
            
            # 청크-엔티티 관계 생성
            for entity_name in chunk_entities:
                entity_id = self._generate_node_id('entity', entity_name)
                
                if entity_id not in self.nodes:
                    self.nodes[entity_id] = Node(
                        id=entity_id,
                        name=entity_name,
                        type='entity_concept',
                        properties={}
                    )
                
                # 포함 관계 엣지
                edge_id = self._generate_edge_id(chunk_id, entity_id, 'contains')
                edge = Edge(
                    id=edge_id,
                    source=chunk_id,
                    target=entity_id,
                    relation_type='contains',
                    properties={'weight': 1.0}
                )
                
                self.edges[edge_id] = edge
    
    def _create_table_nodes(self, tables: List[Dict]):
        """표 데이터를 노드/엣지로 변환"""
        logger.info(f"Creating table nodes from {len(tables)} tables")
        
        for table_idx, table in enumerate(tables):
            table_id = f"table_{table_idx:03d}"
            
            # 표 노드 생성
            table_node = Node(
                id=table_id,
                name=table.get('sheet_name', f'Table {table_idx}'),
                type='table',
                properties={
                    'shape': table.get('shape', (0, 0)),
                    'rows': table.get('shape', (0, 0))[0],
                    'columns': table.get('shape', (0, 0))[1]
                }
            )
            
            self.nodes[table_id] = table_node
            
            # 표 데이터에서 관계 추출
            self._extract_relations_from_table(table, table_id)
    
    def _extract_relations_from_table(self, table: Dict, table_id: str):
        """표에서 관계 추출"""
        data = table.get('data', [])
        
        if not data or len(data) < 2:
            return
        
        # 첫 행을 헤더로 가정
        headers = data[0] if isinstance(data[0], list) else list(data[0].values())
        
        # 데이터 행 처리
        for row_idx, row in enumerate(data[1:], 1):
            row_data = row if isinstance(row, list) else list(row.values())
            
            # 첫 두 열을 주요 엔티티로 사용
            if len(row_data) >= 2:
                entity1 = str(row_data[0]).strip()
                entity2 = str(row_data[1]).strip()
                
                if entity1 and entity2:
                    node1_id = self._generate_node_id('table_entity', entity1)
                    node2_id = self._generate_node_id('table_entity', entity2)
                    
                    # 노드 생성
                    if node1_id not in self.nodes:
                        self.nodes[node1_id] = Node(
                            id=node1_id,
                            name=entity1,
                            type='entity_table',
                            properties={'source': table_id}
                        )
                    
                    if node2_id not in self.nodes:
                        self.nodes[node2_id] = Node(
                            id=node2_id,
                            name=entity2,
                            type='entity_table',
                            properties={'source': table_id}
                        )
                    
                    # 엣지 생성
                    edge_id = self._generate_edge_id(node1_id, node2_id, 'table_relation')
                    edge = Edge(
                        id=edge_id,
                        source=node1_id,
                        target=node2_id,
                        relation_type='table_relation',
                        properties={
                            'table_id': table_id,
                            'row': row_idx
                        }
                    )
                    
                    self.edges[edge_id] = edge
    
    def _construct_graph(self) -> Dict[str, Any]:
        """그래프 구성"""
        graph_data = {
            'type': self.graph_type,
            'nodes': [node.to_dict() for node in self.nodes.values()],
            'edges': [edge.to_dict() for edge in self.edges.values()],
            'statistics': {
                'total_nodes': len(self.nodes),
                'total_edges': len(self.edges),
                'node_types': self._count_node_types(),
                'relation_types': self._count_relation_types(),
                'density': self._calculate_density()
            }
        }
        
        return graph_data
    
    def _count_node_types(self) -> Dict[str, int]:
        """노드 타입별 개수"""
        counts = {}
        for node in self.nodes.values():
            node_type = node.type
            counts[node_type] = counts.get(node_type, 0) + 1
        return counts
    
    def _count_relation_types(self) -> Dict[str, int]:
        """관계 타입별 개수"""
        counts = {}
        for edge in self.edges.values():
            rel_type = edge.relation_type
            counts[rel_type] = counts.get(rel_type, 0) + 1
        return counts
    
    def _calculate_density(self) -> float:
        """그래프 밀도 계산"""
        n = len(self.nodes)
        if n <= 1:
            return 0.0
        
        max_edges = n * (n - 1) / 2
        if max_edges == 0:
            return 0.0
        
        density = len(self.edges) / max_edges
        return round(density, 4)
    
    def _generate_node_id(self, node_type: str, name: str) -> str:
        """노드 ID 생성"""
        import hashlib
        
        # 이름을 기반으로 ID 생성 (일관성 유지)
        name_hash = hashlib.md5(name.encode()).hexdigest()[:8]
        return f"{node_type}_{name_hash}"
    
    def _generate_edge_id(self, source_id: str, target_id: str, rel_type: str) -> str:
        """엣지 ID 생성"""
        return f"edge_{source_id}_{target_id}_{rel_type}"


class HierarchicalGraphGenerator(GraphGenerator):
    """
    계층적 그래프 생성기
    - 상하위 관계 강조
    - 트리/다중 트리 구조
    """
    
    def __init__(self, **kwargs):
        super().__init__(graph_type='hierarchy', **kwargs)
    
    def generate(
        self,
        intermediate_data: Dict,
        enriched_data: Dict = None,
        rag_chunks: List[Dict] = None
    ) -> Dict[str, Any]:
        """계층적 그래프 생성"""
        graph_data = super().generate(intermediate_data, enriched_data, rag_chunks)
        
        # 계층 레벨 계산
        graph_data['hierarchy'] = self._calculate_hierarchy()
        
        return graph_data
    
    def _calculate_hierarchy(self) -> Dict[str, Any]:
        """노드 계층 레벨 계산"""
        hierarchy = {}
        levels = {}
        
        # 루트 노드 (입차수 0)
        in_degree = {node_id: 0 for node_id in self.nodes}
        
        for edge in self.edges.values():
            in_degree[edge.target] = in_degree.get(edge.target, 0) + 1
        
        root_nodes = [nid for nid, degree in in_degree.items() if degree == 0]
        
        # BFS로 레벨 계산
        from collections import deque
        
        queue = deque([(node_id, 0) for node_id in root_nodes])
        visited = set()
        
        while queue:
            node_id, level = queue.popleft()
            
            if node_id in visited:
                continue
            
            visited.add(node_id)
            hierarchy[node_id] = level
            
            # 자식 노드 추가
            for edge in self.edges.values():
                if edge.source == node_id and edge.target not in visited:
                    queue.append((edge.target, level + 1))
        
        return hierarchy


class NetworkGraphGenerator(GraphGenerator):
    """
    네트워크 그래프 생성기
    - 모든 관계 동등
    - 밀도 계산 및 커뮤니티 감지
    """
    
    def __init__(self, **kwargs):
        super().__init__(graph_type='network', **kwargs)
    
    def generate(
        self,
        intermediate_data: Dict,
        enriched_data: Dict = None,
        rag_chunks: List[Dict] = None
    ) -> Dict[str, Any]:
        """네트워크 그래프 생성"""
        graph_data = super().generate(intermediate_data, enriched_data, rag_chunks)
        
        # 노드 중요도 (중심성) 계산
        graph_data['centrality'] = self._calculate_centrality()
        
        # 커뮤니티 감지 (간단한 방식)
        graph_data['communities'] = self._detect_communities()
        
        return graph_data
    
    def _calculate_centrality(self) -> Dict[str, float]:
        """노드 중심성 계산"""
        centrality = {}
        
        # 차수 중심성 (degree centrality)
        for node_id in self.nodes:
            degree = 0
            for edge in self.edges.values():
                if edge.source == node_id or edge.target == node_id:
                    degree += 1
            
            centrality[node_id] = degree / max(1, len(self.nodes) - 1)
        
        return centrality
    
    def _detect_communities(self) -> List[List[str]]:
        """커뮤니티 감지 (그리디 알고리즘)"""
        # 간단한 구현: 연결된 컴포넌트 찾기
        
        from collections import defaultdict
        
        graph = defaultdict(set)
        
        for edge in self.edges.values():
            graph[edge.source].add(edge.target)
            graph[edge.target].add(edge.source)
        
        visited = set()
        communities = []
        
        for node_id in self.nodes:
            if node_id in visited:
                continue
            
            # DFS
            community = []
            stack = [node_id]
            
            while stack:
                current = stack.pop()
                if current in visited:
                    continue
                
                visited.add(current)
                community.append(current)
                
                for neighbor in graph[current]:
                    if neighbor not in visited:
                        stack.append(neighbor)
            
            if community:
                communities.append(community)
        
        return communities
