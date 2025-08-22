import React, { useState, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/contexts/LanguageContext";
import { PaginationComponent } from "@/components/PaginationComponent";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { formatDistanceToNow } from "date-fns";
import { ko } from "date-fns/locale";
import { Loader2 } from "lucide-react";
import { FormDescription } from "@/components/ui/form";


// Remove hardcoded organization categories import - now using API data

import { NewCategoryDialog } from "@/components/NewCategoryDialog";
import { usePagination } from "@/hooks/usePagination";
import AgentFileUploadModal from "@/components/AgentFileUploadModal";
import IconChangeModal from "@/components/IconChangeModal";

// AgentDocumentList component
interface AgentDocumentListProps {
  agentId?: number;
}

const AgentDocumentList: React.FC<AgentDocumentListProps> = ({ agentId }) => {
  const { t } = useLanguage();
  const { data: documents, refetch } = useQuery({
    queryKey: [`/api/admin/documents`, agentId],
    enabled: !!agentId,
    refetchOnWindowFocus: true,
    refetchInterval: 5000, // 5초마다 자동 새로고침
    queryFn: async () => {
      const response = await fetch('/api/admin/documents', {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to fetch documents');
      }
      return response.json();
    }
  });

  const { toast } = useToast();

  // 선택된 에이전트의 문서만 필터링
  const agentDocuments = useMemo(() => {
    if (!documents || !agentId) return [];
    return documents.filter((doc: any) => doc.agentId === agentId);
  }, [documents, agentId]);

  // 문서 가시성 토글 뮤테이션
  const toggleDocumentVisibilityMutation = useMutation({
    mutationFn: async ({ documentId, isVisible }: { documentId: number; isVisible: boolean }) => {
      const response = await fetch(`/api/documents/${documentId}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isVisible })
      });
      if (!response.ok) throw new Error('Failed to update document visibility');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/admin/documents`, agentId] });
      toast({
        title: "설정 변경 완료",
        description: "문서 노출 설정이 변경되었습니다."
      });
    },
    onError: () => {
      toast({
        title: "설정 변경 실패",
        description: "문서 노출 설정 변경 중 오류가 발생했습니다.",
        variant: "destructive"
      });
    }
  });

  // 문서 학습 사용 토글 뮤테이션
  const toggleDocumentTrainingMutation = useMutation({
    mutationFn: async ({ documentId, isUsedForTraining }: { documentId: number; isUsedForTraining: boolean }) => {
      const response = await fetch(`/api/documents/${documentId}/training`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isUsedForTraining })
      });
      if (!response.ok) throw new Error('Failed to update document training setting');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/admin/documents`, agentId] });
      toast({
        title: "설정 변경 완료",
        description: "문서 학습 설정이 변경되었습니다."
      });
    },
    onError: () => {
      toast({
        title: "설정 변경 실패",
        description: "문서 학습 설정 변경 중 오류가 발생했습니다.",
        variant: "destructive"
      });
    }
  });

  // 문서-에이전트 연결 업데이트 뮤테이션
  const updateDocumentAgentConnectionsMutation = useMutation({
    mutationFn: async ({ documentId, connectedAgents }: { documentId: number; connectedAgents: number[] }) => {
      const response = await fetch(`/api/documents/${documentId}/agent-connections`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ connectedAgents })
      });
      if (!response.ok) throw new Error('Failed to update document agent connections');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/admin/documents`] });
      toast({
        title: "에이전트 연결 완료",
        description: "선택한 에이전트들에 문서가 연결되었습니다."
      });
    },
    onError: () => {
      toast({
        title: "연결 실패",
        description: "문서와 에이전트 연결 중 오류가 발생했습니다.",
        variant: "destructive"
      });
    }
  });

  // 문서 연결된 에이전트 조회 기능 임시 비활성화 (로그인 문제 해결을 위해)

  // 파일 크기 포맷
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  // 날짜 포맷
  const formatDate = (dateString: string) => {
    try {
      return new Date(dateString).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
    } catch {
      return "날짜 오류";
    }
  };

  // 문서 종류 매핑
  const getDocumentTypeBadge = (doc: any) => {
    // 사용자가 설정한 문서 종류가 있으면 사용, 없으면 파일 확장자 기준
    if (doc.type) {
      return { label: doc.type, color: 'default' };
    }
    
    // 파일 확장자 기준 자동 분류
    const extension = doc.originalName?.split('.').pop()?.toLowerCase() || '';
    switch (extension) {
      case 'pdf': return { label: 'PDF', color: 'destructive' };
      case 'doc': 
      case 'docx': return { label: 'Word', color: 'default' };
      case 'ppt': 
      case 'pptx': return { label: 'PowerPoint', color: 'secondary' };
      case 'xls': 
      case 'xlsx': return { label: 'Excel', color: 'outline' };
      case 'txt': return { label: 'Text', color: 'secondary' };
      default: return { label: '기타', color: 'outline' };
    }
  };

  // 문서 미리보기
  const handleDocumentPreview = async (doc: any) => {
    try {
      const response = await fetch(`/api/admin/documents/${doc.id}/preview`, {
        method: 'GET',
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`미리보기 실패: ${response.status}`);
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      window.open(url, '_blank');
      
      toast({
        title: "미리보기 열림",
        description: `${doc.originalName} 문서가 새 창에서 열렸습니다.`,
      });
    } catch (error: any) {
      toast({
        title: "미리보기 실패",
        description: error instanceof Error ? error.message : "문서 미리보기 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // 문서 다운로드
  const handleDocumentDownload = async (doc: any) => {
    try {
      const response = await fetch(`/api/admin/documents/${doc.id}/download`, {
        method: 'GET',
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`다운로드 실패: ${response.status}`);
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = doc.originalName || doc.filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "다운로드 완료",
        description: `${doc.originalName} 파일이 다운로드되었습니다.`,
      });
    } catch (error: any) {
      toast({
        title: "다운로드 실패",
        description: error instanceof Error ? error.message : "문서 다운로드 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // 문서 삭제
  const handleDocumentDelete = async (doc: any) => {
    if (!confirm(`"${doc.originalName}" 문서를 삭제하시겠습니까?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/admin/documents/${doc.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error(`삭제 실패: ${response.status}`);
      }
      
      // 캐시 무효화
      queryClient.invalidateQueries({ queryKey: ['/api/admin/documents'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/documents', agentId] });
      
      toast({
        title: "삭제 완료",
        description: `${doc.originalName} 문서가 삭제되었습니다.`,
      });
    } catch (error: any) {
      toast({
        title: "삭제 실패",
        description: error instanceof Error ? error.message : "문서 삭제 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="border-t pt-6">
      <div className="flex items-center justify-between mb-4">
        <Label className="text-lg font-semibold">업로드된 문서 목록</Label>
        <Badge variant="outline">총 {agentDocuments.length}개</Badge>
      </div>
      
      {agentDocuments.length === 0 ? (
        <div className="border rounded-lg p-8 text-center text-gray-500 dark:text-gray-400">
          <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p className="text-sm">업로드된 문서가 없습니다</p>
          <p className="text-xs mt-1">위의 업로드 영역을 사용해서 문서를 추가하세요</p>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-800">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  문서명
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  종류
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  크기
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  업로드 날짜
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  노출 설정
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  학습 적용
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  설정
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
              {agentDocuments.map((doc: any) => {
                const docType = getDocumentTypeBadge(doc);
                return (
                  <tr key={doc.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                    <td className="px-4 py-4">
                      <div className="flex items-center">
                        <FileText className="w-5 h-5 text-blue-500 mr-2" />
                        <div>
                          <div className="text-sm font-medium text-gray-900 dark:text-gray-100">
                            {doc.originalName || doc.filename}
                          </div>
                          <div className="text-sm text-gray-500 dark:text-gray-400">
                            {doc.description || '설명 없음'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Badge variant={docType.color as any}>{docType.label}</Badge>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-900 dark:text-gray-100">
                      {formatFileSize(doc.size)}
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-500 dark:text-gray-400">
                      {formatDate(doc.createdAt)}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleDocumentVisibilityMutation.mutate({
                            documentId: doc.id,
                            isVisible: !doc.isVisibleToUsers
                          })}
                          disabled={toggleDocumentVisibilityMutation.isPending}
                          className="p-1"
                          title={doc.isVisibleToUsers ? "일반 사용자에게 노출됨" : "일반 사용자에게 숨김"}
                        >
                          {doc.isVisibleToUsers ? (
                            <Eye className="w-4 h-4 text-green-600" />
                          ) : (
                            <EyeOff className="w-4 h-4 text-gray-400" />
                          )}
                        </Button>
                        <span className="text-xs text-gray-500">
                          {doc.isVisibleToUsers ? "노출" : "비노출"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center space-x-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleDocumentTrainingMutation.mutate({
                            documentId: doc.id,
                            isUsedForTraining: !doc.isUsedForTraining
                          })}
                          disabled={toggleDocumentTrainingMutation.isPending}
                          className="p-1"
                          title={doc.isUsedForTraining ? "에이전트 학습에 사용됨" : "에이전트 학습에 사용 안함"}
                        >
                          {doc.isUsedForTraining ? (
                            <Brain className="w-4 h-4 text-blue-600" />
                          ) : (
                            <BrainCircuit className="w-4 h-4 text-gray-400" />
                          )}
                        </Button>
                        <span className="text-xs text-gray-500">
                          {doc.isUsedForTraining ? "학습" : "미학습"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex space-x-1">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          title="미리보기"
                          onClick={() => handleDocumentPreview(doc)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          title={t('admin.download')}
                          onClick={() => handleDocumentDownload(doc)}
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          title="삭제" 
                          className="text-red-600 hover:text-red-700"
                          onClick={() => handleDocumentDelete(doc)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// UserActiveAgents component
interface UserActiveAgentsProps {
  userId?: string;
  getUserRoleForAgent: (userData: any, agent: any) => string;
  getUserRoleDisplayForAgent: (userData: any, agent: any) => string;
  onAgentClick?: (agent: any) => void;
}

const UserActiveAgents: React.FC<UserActiveAgentsProps> = ({ userId, getUserRoleForAgent, getUserRoleDisplayForAgent, onAgentClick }) => {
  const { t } = useLanguage();
  const { data: userConversations, isLoading, error } = useQuery({
    queryKey: [`/api/admin/users/${userId}/conversations`],
    enabled: !!userId,
  });

  const { data: userData } = useQuery({
    queryKey: [`/api/admin/users/${userId}`],
    enabled: !!userId,
  });

  console.log('UserActiveAgents - userId:', userId, 'conversations:', userConversations, 'userData:', userData);

  // 헬퍼 함수들
  const getCategoryBadgeColor = (category: string) => {
    // 에이전트 유형 뱃지는 색깔 등 시각적으로 부각시키지 않음
    return "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400";
  };

  const getSystemRoleInKorean = (role: string) => {
    switch (role) {
      case "user": return "일반 사용자";
      case "master_admin": return "마스터 관리자";
      case "operation_admin": return "운영 관리자";
      case "category_admin": return "카테고리 관리자";
      case "agent_admin": return "에이전트 관리자";
      case "qa_admin": return "QA 관리자";
      case "doc_admin": return "문서 관리자";
      case "external": return "외부 사용자";
      default: return "일반 사용자";
    }
  };

  const getSystemRoleBadgeColor = (role: string) => {
    switch (role) {
      case "master_admin": return "bg-red-100 text-red-800 border-red-200";
      case "operation_admin": return "bg-purple-100 text-purple-800 border-purple-200";
      case "category_admin": return "bg-blue-100 text-blue-800 border-blue-200";
      case "agent_admin": return "bg-green-100 text-green-800 border-green-200";
      case "qa_admin": return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "doc_admin": return "bg-orange-100 text-orange-800 border-orange-200";
      case "external": return "bg-gray-100 text-gray-800 border-gray-200";
      default: return "bg-gray-50 text-gray-600 border-gray-200";
    }
  };





  if (!userId) {
    return (
      <div className="text-center py-8">
        <div className="text-gray-500 dark:text-gray-400">사용자를 선택해주세요.</div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="text-center py-8">
        <div className="text-gray-500 dark:text-gray-400">{t('admin.loading')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <div className="text-red-500">데이터를 불러오는 중 오류가 발생했습니다.</div>
      </div>
    );
  }

  if (!userConversations || !Array.isArray(userConversations) || userConversations.length === 0) {
    return (
      <div className="text-center py-8">
        <div className="text-gray-500 dark:text-gray-400">사용 중인 에이전트가 없습니다.</div>
      </div>
    );
  }

  // 중복 에이전트 제거
  const uniqueConversations = userConversations.reduce((acc: any[], conversation: any) => {
    const agent = conversation.agent;
    if (!agent) return acc;
    
    // 이미 같은 에이전트가 있는지 확인
    const existingIndex = acc.findIndex(item => item.agent.id === agent.id);
    if (existingIndex === -1) {
      acc.push(conversation);
    } else {
      // 더 최근 대화로 업데이트
      if (new Date(conversation.lastMessageAt || 0) > new Date(acc[existingIndex].lastMessageAt || 0)) {
        acc[existingIndex] = conversation;
      }
    }
    return acc;
  }, []);

  return (
    <div className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-800 max-h-96 overflow-y-auto">
      <div className="space-y-3">
        {uniqueConversations.map((conversation: any, index: number) => {
          const agent = conversation.agent;
          if (!agent) return null;
          
          return (
            <div 
              key={`${agent.id}-${conversation.id}` || index} 
              className="border rounded-lg p-3 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
              onClick={() => onAgentClick?.(agent)}
            >
              <div className="flex items-start space-x-3">
                <div 
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-medium flex-shrink-0"
                  style={{ backgroundColor: agent.backgroundColor || '#4F46E5' }}
                >
                  {agent.icon?.startsWith('/uploads') ? (
                    <img 
                      src={agent.icon} 
                      alt={agent.name}
                      className="w-8 h-8 rounded-full object-cover"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.style.display = 'none';
                        const fallback = target.parentElement?.querySelector('.fallback-icon') as HTMLElement;
                        if (fallback) fallback.style.display = 'block';
                      }}
                    />
                  ) : null}
                  <span 
                    className={`fallback-icon text-sm ${agent.icon?.startsWith('/uploads') ? 'hidden' : 'block'}`}
                    style={{ display: agent.icon?.startsWith('/uploads') ? 'none' : 'block' }}
                  >
                    {agent.icon === 'Bot' ? (
                      <Bot className="w-4 h-4" />
                    ) : agent.icon && !agent.icon.startsWith('/uploads') ? (
                      agent.icon
                    ) : (
                      agent.name?.charAt(0) || '?'
                    )}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-medium text-sm text-gray-900 dark:text-white truncate">
                      {agent.name}
                    </h4>
                    <Badge variant="outline" className={`text-xs flex-shrink-0 ml-2 ${getCategoryBadgeColor(agent.category || agent.type)}`}>
                      {agent.category || agent.type}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-600 dark:text-gray-300 mb-2 line-clamp-1">
                    {agent.description || '에이전트 설명이 없습니다.'}
                  </p>
                  <div className="flex items-center justify-between">
                    <Badge 
                      variant="outline" 
                      className={`text-xs ${getSystemRoleBadgeColor(getUserRoleForAgent(userData, agent))} font-medium`}
                    >
                      {getUserRoleDisplayForAgent(userData, agent)}
                    </Badge>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {conversation.lastMessageAt 
                        ? formatDistanceToNow(new Date(conversation.lastMessageAt), { addSuffix: true, locale: ko })
                        : '2025.06.27'
                      }
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// UserActiveAgentsSection component with count
interface UserActiveAgentsSectionProps {
  userId?: string;
  getUserRoleForAgent: (userData: any, agent: any) => string;
  getUserRoleDisplayForAgent: (userData: any, agent: any) => string;
  onAgentClick?: (agent: any) => void;
}

const UserActiveAgentsSection: React.FC<UserActiveAgentsSectionProps> = ({ userId, getUserRoleForAgent, getUserRoleDisplayForAgent, onAgentClick }) => {
  const { data: userConversations } = useQuery({
    queryKey: [`/api/admin/users/${userId}/conversations`],
    enabled: !!userId,
  });

  // 중복 에이전트 제거하여 개수 계산
  const uniqueAgentCount = useMemo(() => {
    if (!userConversations || !Array.isArray(userConversations)) return 0;
    
    const uniqueAgents = userConversations.reduce((acc: any[], conversation: any) => {
      const agent = conversation.agent;
      if (!agent) return acc;
      
      // 이미 같은 에이전트가 있는지 확인
      const existingIndex = acc.findIndex(item => item.id === agent.id);
      if (existingIndex === -1) {
        acc.push(agent);
      }
      return acc;
    }, []);
    
    return uniqueAgents.length;
  }, [userConversations]);

  return (
    <>
      <Label className="peer-disabled:cursor-not-allowed peer-disabled:opacity-70 font-medium text-[14px]">
        사용 중인 에이전트 목록 ({uniqueAgentCount}개)
      </Label>
      <UserActiveAgents 
        userId={userId} 
        getUserRoleForAgent={getUserRoleForAgent}
        getUserRoleDisplayForAgent={getUserRoleDisplayForAgent}
        onAgentClick={onAgentClick}
      />
    </>
  );
};

import { 
  Users, 
  MessageSquare, 
  Bot,
  Clock,
  BarChart3,
  DollarSign,
  Settings, 
  Database,
  FileText,
  Shield,
  TrendingUp,
  Activity,
  Plus,
  Edit,
  Trash2,
  LogOut,
  Home,
  User,
  GraduationCap,
  BookOpen,
  Brain,
  RefreshCw,
  Zap,
  Target,
  Coffee,
  Music,
  Heart,
  Upload,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Palette,
  XCircle,
  Menu,
  Download,
  ExternalLink,
  Eye,
  X,
  ChevronsUpDown,
  Code,
  FlaskRound,
  Map,
  Languages,
  Dumbbell,
  Lightbulb,
  Pen,
  Calendar,
  Bot as BotIcon,
  Database as DatabaseIcon,
  FileText as FileTextIcon,
  AlertTriangle,
  AlertCircle,
  CheckCircle,
  HardDrive,
  Star,
  BrainCircuit,
  EyeOff,
  ImageIcon,
  Info,
  UserCog,
  Share2,
  FileUp,
  Clipboard,
} from "lucide-react";
import { Link } from "wouter";

interface User {
  id: string;
  username: string;
  role: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  createdAt: string;
  lastLoginAt?: string;
  isActive: boolean;
}

interface Agent {
  id: number;
  name: string;
  description: string;
  category: string;
  icon: string;
  backgroundColor: string;
  isActive: boolean;
  createdAt: string;
  messageCount: number;
  averageRating?: number;
}

interface SystemStats {
  totalUsers: number;
  activeUsers: number;
  totalAgents: number;
  activeAgents: number;
  totalConversations: number;
  totalMessages: number;
  todayMessages: number;
  weeklyGrowth: number;
}

const agentSchema = z.object({
  // 📌 기본 정보
  name: z.string().min(1, "에이전트 이름은 필수입니다").max(20, "에이전트 이름은 최대 20자입니다"),
  description: z.string().max(200, "설명은 최대 200자입니다").optional(),
  category: z.string().min(1, "카테고리를 선택해주세요"),
  icon: z.string().optional(),
  backgroundColor: z.string().optional(),
  
  // 📌 소속 및 상태
  upperCategory: z.string().optional(),
  lowerCategory: z.string().optional(),
  detailCategory: z.string().optional(),
  status: z.enum(["active", "inactive", "pending"]).optional(),
  
  // 📌 모델 및 응답 설정
  llmModel: z.string().optional(),
  chatbotType: z.string().optional(),
  maxInputLength: z.number().optional(),
  maxOutputLength: z.number().optional(),
  
  // 📌 페르소나 설정 (새로운 필드들)
  personaNickname: z.string().optional(),
  speechStyle: z.string().optional(),

  personality: z.string().optional(),
  additionalPrompt: z.string().optional(),
  
  // 📌 파일 업로드 설정
  documentType: z.string().optional(),
  maxFileSize: z.string().optional(),
  
  // 📌 권한 및 접근 설정
  visibility: z.string().optional(),
  managerId: z.string().optional(),
  agentEditorIds: z.array(z.string()).optional(),
  documentManagerIds: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

type AgentFormData = z.infer<typeof agentSchema>;

const userEditSchema = z.object({
  name: z.string().min(1, "이름은 필수입니다"),
  email: z.string().email("올바른 이메일 형식이어야 합니다").optional().or(z.literal("")),
  userType: z.enum(["student", "faculty", "other"]).optional(),
  upperCategory: z.string().optional(),
  lowerCategory: z.string().optional(),
  detailCategory: z.string().optional(),
  position: z.string().optional(),
  role: z.enum([
    "master_admin", 
    "operation_admin", 
    "category_admin", 
    "agent_admin", 
    "qa_admin", 
    "doc_admin", 
    "user", 
    "external"
  ]),
  status: z.enum(["active", "inactive", "locked", "pending"]),
});

type UserEditFormData = z.infer<typeof userEditSchema>;

// 새 사용자 생성 스키마
const newUserSchema = z.object({
  name: z.string().min(1, "이름을 입력해주세요"),
  email: z.string().email("유효한 이메일 주소를 입력해주세요"),
  userId: z.string().min(1, "사용자 ID를 입력해주세요"),
  userType: z.enum(["student", "faculty"], { required_error: "사용자 타입을 선택해주세요" }),
  upperCategory: z.string().optional(),
  lowerCategory: z.string().optional(),
  detailCategory: z.string().optional(),
  position: z.string().optional(),
  role: z.enum([
    "user", "master_admin", "operation_admin", "category_admin", 
    "agent_admin", "qa_admin", "doc_admin", "external"
  ]).optional(),
  status: z.enum(["active", "inactive", "locked", "pending"]),
});

type NewUserFormData = z.infer<typeof newUserSchema>;

const orgCategoryEditSchema = z.object({
  name: z.string().min(1, "조직명은 필수입니다"),
  upperCategory: z.string().optional(),
  lowerCategory: z.string().optional(),
  detailCategory: z.string().optional(),
  description: z.string().optional(),
  status: z.enum(["활성", "비활성", "등록 승인 대기중"]),
});

type OrgCategoryEditFormData = z.infer<typeof orgCategoryEditSchema>;

// 토큰 사용량 데이터 타입
interface TokenUsage {
  id: string;
  timestamp: string;
  agentName: string;
  question: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  indexTokens: number;
  preprocessingTokens: number;
  totalTokens: number;
  upperCategory?: string;
  lowerCategory?: string;
  detailCategory?: string;
}

function MasterAdmin() {
  const { t, language } = useLanguage();
  const [activeTab, setActiveTab] = useState("dashboard");
  
  // 에이전트 검색 모달 상태
  const [isAgentSearchDialogOpen, setIsAgentSearchDialogOpen] = useState(false);
  
  // 페이지네이션 상태들 - 모든 관리 목록에 동일하게 적용
  const [organizationCurrentPage, setOrganizationCurrentPage] = useState(1);
  const [userCurrentPage, setUserCurrentPage] = useState(1);
  const [agentCurrentPage, setAgentCurrentPage] = useState(1);
  const AGENTS_PER_PAGE = 15;
  const [documentCurrentPage, setDocumentCurrentPage] = useState(1);
  const [qaLogCurrentPage, setQaLogCurrentPage] = useState(1);
  const [tokenCurrentPage, setTokenCurrentPage] = useState(1);
  const [documentAgentCurrentPage, setDocumentAgentCurrentPage] = useState(1);
  
  // 페이지네이션 설정 (모든 관리 섹션에 일관된 15개 항목)
  const ITEMS_PER_PAGE = 15;

  // 에이전트 관리 상태
  const [agentSearchTerm, setAgentSearchTerm] = useState("");
  const [agentCategoryFilter, setAgentCategoryFilter] = useState("all");
  const [agentHasSearched, setAgentHasSearched] = useState(false);
  const [isAgentDialogOpen, setIsAgentDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<any>(null);
  const [agentCreationTab, setAgentCreationTab] = useState<'basic' | 'persona' | 'model' | 'upload'>('basic');

  // 에이전트 검색 함수
  const handleAgentSearch = () => {
    setAgentHasSearched(true);
    setAgentCurrentPage(1);
  };

  // 헬퍼 함수들
  const getUserRoleForAgent = (userData: any, agent: any) => {
    if (!userData || !agent) return 'user';
    
    console.log('MasterAdmin getUserRoleForAgent - userData:', userData, 'agent:', agent);
    console.log('agent.managerId:', agent.managerId, 'userData.id:', userData.id, 'userData.username:', userData.username);
    
    // 마스터 관리자는 항상 마스터 관리자로 표시
    if ((userData as any).role === 'master_admin') {
      return 'master_admin';
    }
    
    // 에이전트 관리자인지 확인
    if (agent.managerId === userData.id || agent.managerId === userData.username) {
      console.log('Found agent manager match in MasterAdmin!');
      return 'agent_admin';
    }
    
    // 에이전트 편집자인지 확인
    if (agent.agentEditorIds && agent.agentEditorIds.includes(userData.id || userData.username)) {
      return 'agent_admin';
    }
    
    // 문서 관리자인지 확인
    if (agent.documentManagerIds && agent.documentManagerIds.includes(userData.id || userData.username)) {
      return 'doc_admin';
    }
    
    // 기본값은 사용자의 시스템 역할
    console.log('Falling back to user role in MasterAdmin:', (userData as any).role);
    return (userData as any).role || 'user';
  };

  const getUserRoleDisplayForAgent = (userData: any, agent: any) => {
    const role = getUserRoleForAgent(userData, agent);
    const getSystemRoleInKorean = (role: string) => {
      switch (role) {
        case "user": return "일반 사용자";
        case "master_admin": return "마스터 관리자";
        case "operation_admin": return "운영 관리자";
        case "category_admin": return "카테고리 관리자";
        case "agent_admin": return "에이전트 관리자";
        case "qa_admin": return "QA 관리자";
        case "doc_admin": return "문서 관리자";
        case "external": return "외부 사용자";
        default: return "일반 사용자";
      }
    };
    return getSystemRoleInKorean(role);
  };
  
  // 토큰 관리 상태
  const [tokenPeriodFilter, setTokenPeriodFilter] = useState("month");
  const [tokenUpperCategoryFilter, setTokenUpperCategoryFilter] = useState("all");
  const [tokenLowerCategoryFilter, setTokenLowerCategoryFilter] = useState("all");
  const [tokenDetailCategoryFilter, setTokenDetailCategoryFilter] = useState("all");
  const [tokenKeywordFilter, setTokenKeywordFilter] = useState("");
  const [tokenModelFilter, setTokenModelFilter] = useState("all");
  const [tokenSortField, setTokenSortField] = useState<keyof TokenUsage>('timestamp');
  const [tokenSortDirection, setTokenSortDirection] = useState<'asc' | 'desc'>('desc');

  // 토큰 정렬 함수
  const handleTokenSort = (field: string) => {
    if (tokenSortField === field) {
      setTokenSortDirection(tokenSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setTokenSortField(field as keyof TokenUsage);
      setTokenSortDirection('desc');
    }
  };

  // Q&A 로그 조직 상태
  const [qaSelectedUpperCategory, setQASelectedUpperCategory] = useState('all');
  const [qaSelectedLowerCategory, setQASelectedLowerCategory] = useState('all');
  const [qaSelectedDetailCategory, setQASelectedDetailCategory] = useState('all');
  
  // Q&A 로그 추가 필터 상태
  const [qaUserTypeFilter, setQaUserTypeFilter] = useState('all');
  const [qaPeriodFilter, setQaPeriodFilter] = useState('today');
  const [qaSearchQuery, setQaSearchQuery] = useState('');
  
  // Q&A 로그 정렬 상태
  const [qaSortField, setQaSortField] = useState<string>('');
  const [qaSortDirection, setQaSortDirection] = useState<'asc' | 'desc'>('asc');

  // Q&A 로그 정렬 함수
  const handleQASort = (field: string) => {
    if (qaSortField === field) {
      setQaSortDirection(qaSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setQaSortField(field);
      setQaSortDirection('desc');
    }
  };
  
  // 질의응답 상세보기 모달 상태
  const [showQADetailModal, setShowQADetailModal] = useState(false);
  const [selectedQALog, setSelectedQALog] = useState<any>(null);
  const [conversationMessages, setConversationMessages] = useState<any[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  
  // 대화 메시지 가져오기 함수
  const fetchConversationMessages = async (conversationId: number) => {
    setLoadingMessages(true);
    try {
      const response = await fetch(`/api/admin/conversations/${conversationId}/messages`);
      if (!response.ok) throw new Error('Failed to fetch messages');
      const messages = await response.json();
      setConversationMessages(messages);
    } catch (error) {
      console.error('Error fetching conversation messages:', error);
      setConversationMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  };
  
  // 토큰 상세 모달에서 대화 메시지 가져오기
  const fetchTokenDetailMessages = async (conversationId: number) => {
    try {
      const response = await fetch(`/api/admin/conversations/${conversationId}/messages`);
      if (!response.ok) throw new Error('Failed to fetch messages');
      const messages = await response.json();
      setTokenDetailMessages(messages);
    } catch (error) {
      console.error('Error fetching token detail messages:', error);
      setTokenDetailMessages([]);
    }
  };

  // 디버깅을 위한 모달 상태 추적
  React.useEffect(() => {
    console.log('QA Modal State Changed:', { showQADetailModal, selectedQALog: !!selectedQALog });
    
    // 모달이 열리고 selectedQALog가 있을 때 메시지와 코멘트 가져오기
    if (showQADetailModal && selectedQALog?.id) {
      fetchConversationMessages(selectedQALog.id);
      loadQACommentMutation.mutate(selectedQALog.id);
    } else {
      setConversationMessages([]);
      setImprovementComment('');
    }
  }, [showQADetailModal, selectedQALog]);

  // 토큰 상세 모달 상태
  const [isTokenDetailDialogOpen, setIsTokenDetailDialogOpen] = useState(false);
  const [selectedTokenDetail, setSelectedTokenDetail] = useState<any>(null);
  const [tokenDetailMessages, setTokenDetailMessages] = useState<any[]>([]);

  // 토큰 상세 모달 상태 추적
  React.useEffect(() => {
    if (isTokenDetailDialogOpen && selectedTokenDetail?.id) {
      fetchTokenDetailMessages(selectedTokenDetail.id);
    } else {
      setTokenDetailMessages([]);
    }
  }, [isTokenDetailDialogOpen, selectedTokenDetail]);
  
  // 개선요청 및 코멘트 모달 상태
  const [improvementComment, setImprovementComment] = useState('');
  const [isLoadingComment, setIsLoadingComment] = useState(false);

  // Manager tab 상태 (에이전트 상세 모달에서 사용)
  const [currentManagerTab, setCurrentManagerTab] = useState<'agent' | 'document' | 'qa'>('agent');

  // Manager tab change handler with search state reset
  const handleManagerTabChange = (value: 'agent' | 'document' | 'qa') => {
    setCurrentManagerTab(value);
    // Reset search states when switching tabs
    setManagerSearchQuery('');
    setManagerFilterUpperCategory('all');
    setManagerFilterLowerCategory('all'); 
    setManagerFilterDetailCategory('all');
    setManagerCurrentPage(1);
  };

  // QA 개선 코멘트 관련 뮤테이션
  const saveQACommentMutation = useMutation({
    mutationFn: async ({ conversationId, comment }: { conversationId: number; comment: string }) => {
      const response = await fetch('/api/admin/qa-comments', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ conversationId, comment }),
      });
      if (!response.ok) throw new Error('Failed to save comment');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "저장 완료",
        description: "개선 요청 코멘트가 저장되었습니다.",
      });
      setImprovementComment('');
    },
    onError: (error) => {
      console.error('QA comment save error:', error);
      toast({
        title: "저장 실패",
        description: "개선 요청 코멘트 저장에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  const loadQACommentMutation = useMutation({
    mutationFn: async (conversationId: number) => {
      const response = await fetch(`/api/admin/qa-comments/${conversationId}`, {
        credentials: 'include',
      });
      if (response.status === 404) {
        return null; // 코멘트가 없는 경우
      }
      if (!response.ok) throw new Error('Failed to load comment');
      return response.json();
    },
    onSuccess: (data) => {
      if (data && data.comment) {
        setImprovementComment(data.comment);
      } else {
        setImprovementComment('');
      }
    },
    onError: (error) => {
      console.error('QA comment load error:', error);
      setImprovementComment('');
    },
  });

  // Missing state variables for QA modal functionality
  const [isDocumentDetailOpen, setIsDocumentDetailOpen] = useState(false);
  const [documentDetailData, setDocumentDetailData] = useState(null);

  // Custom user access filtering states
  const [filteredUsersForCustomAccess, setFilteredUsersForCustomAccess] = useState([]);
  const [selectedCustomUsers, setSelectedCustomUsers] = useState([]);
  const [userFilterSearchQuery, setUserFilterSearchQuery] = useState('');
  const [userFilterUpperCategory, setUserFilterUpperCategory] = useState('all');
  const [userFilterLowerCategory, setUserFilterLowerCategory] = useState('all');
  const [userFilterDetailCategory, setUserFilterDetailCategory] = useState('all');

  // API 쿼리들을 먼저 선언
  // 관리자 목록 조회 (마스터 관리자, 에이전트 관리자만 필터링)
  const { data: allManagers } = useQuery<User[]>({
    queryKey: ['/api/admin/managers'],
    queryFn: async () => {
      const response = await fetch('/api/admin/managers');
      if (!response.ok) throw new Error('Failed to fetch managers');
      return response.json();
    }
  });

  // 에이전트 목록 조회
  const { data: agents, isLoading: agentIsLoading } = useQuery<Agent[]>({
    queryKey: ['/api/admin/agents'],
    queryFn: async () => {
      const response = await fetch('/api/admin/agents');
      if (!response.ok) throw new Error('Failed to fetch agents');
      return response.json();
    }
  });

  // 에이전트 필터링 및 정렬 로직 (agents 선언 후 위치)
  const filteredSortedAgents = useMemo(() => {
    if (!agents) return [];
    
    let filtered = [...agents];
    
    if (agentHasSearched) {
      if (agentSearchTerm.trim()) {
        const searchTerm = agentSearchTerm.toLowerCase();
        filtered = filtered.filter(agent =>
          agent.name.toLowerCase().includes(searchTerm) ||
          agent.description?.toLowerCase().includes(searchTerm)
        );
      }
      
      if (agentCategoryFilter !== "all") {
        filtered = filtered.filter(agent =>
          agent.category === agentCategoryFilter
        );
      }
    }
    
    return filtered.sort((a, b) => a.name.localeCompare(b.name));
  }, [agents, agentSearchTerm, agentCategoryFilter, agentHasSearched]);

  // 에이전트 페이지네이션
  const totalAgentPages = Math.ceil(filteredSortedAgents.length / ITEMS_PER_PAGE);
  const paginatedAgents = useMemo(() => {
    const startIndex = (agentCurrentPage - 1) * ITEMS_PER_PAGE;
    return filteredSortedAgents.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredSortedAgents, agentCurrentPage]);

  // 에이전트 생성 폼
  const agentForm = useForm<AgentFormData>({
    resolver: zodResolver(agentSchema),
    defaultValues: {
      name: "",
      description: "",
      category: "",
      isActive: true,
    },
  });

  // 에이전트 생성 뮤테이션
  const createAgentMutation = useMutation({
    mutationFn: async (data: AgentFormData) => {
      const response = await apiRequest('/api/admin/agents', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/agents'] });
      setIsAgentDialogOpen(false);
      agentForm.reset();
      toast({
        title: "에이전트 생성 완료",
        description: "새 에이전트가 성공적으로 생성되었습니다.",
      });
    },
    onError: (error) => {
      toast({
        title: "에이전트 생성 실패",
        description: error.message || "에이전트 생성 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });



  // 실제 conversation 로그 데이터 조회
  const { data: conversationLogs, error: conversationLogsError, isLoading: conversationLogsLoading } = useQuery({
    queryKey: ['/api/admin/conversations'],
    queryFn: async () => {
      console.log('Fetching conversation logs...');
      const response = await fetch('/api/admin/conversations', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      console.log('Conversation logs response status:', response.status);
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Conversation logs fetch failed:', response.status, response.statusText, errorText);
        throw new Error(`Failed to fetch conversation logs: ${response.status} - ${errorText}`);
      }
      const data = await response.json();
      console.log('Conversation logs loaded successfully:', data?.length || 0, 'conversations');
      console.log('Sample conversation log:', data?.[0]);
      return data;
    },
    retry: 3,
    retryDelay: 1000,
  });

  // Messages data query for QA modal functionality
  const { data: messages } = useQuery({
    queryKey: ['/api/admin/messages'],
    queryFn: async () => {
      const response = await fetch('/api/admin/messages', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      if (!response.ok) {
        throw new Error('Failed to fetch messages');
      }
      return response.json();
    }
  });

  // Rename conversationLogs to conversations for consistency with QA modal
  const conversations = conversationLogs;

  // 조직 카테고리 데이터 조회
  const { data: organizationCategories } = useQuery({
    queryKey: ['/api/admin/organization-categories'],
    queryFn: async () => {
      const response = await fetch('/api/admin/organization-categories', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      if (!response.ok) {
        throw new Error('Failed to fetch organization categories');
      }
      return response.json();
    }
  });

  // 인기 질문 TOP 5 데이터 조회
  const { data: popularQuestions, isLoading: popularQuestionsLoading, error: popularQuestionsError } = useQuery({
    queryKey: ['/api/admin/popular-questions'],
    queryFn: async () => {
      const response = await fetch('/api/admin/popular-questions', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        }
      });
      if (!response.ok) {
        console.error('Popular questions fetch failed:', response.status, response.statusText);
        throw new Error(`Failed to fetch popular questions: ${response.status}`);
      }
      const data = await response.json();
      console.log('Popular questions loaded:', data?.length || 0, 'questions');
      return data;
    },
    retry: 2,
    retryDelay: 1000,
  });





  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isNewUserDialogOpen, setIsNewUserDialogOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [isAgentDetailDialogOpen, setIsAgentDetailDialogOpen] = useState(false);


  const [isLmsDialogOpen, setIsLmsDialogOpen] = useState(false);
  const [isUserDetailDialogOpen, setIsUserDetailDialogOpen] = useState(false);
  const [userSortField, setUserSortField] = useState<string>('name');
  const [userSortDirection, setUserSortDirection] = useState<'asc' | 'desc'>('asc');
  const [selectedUniversity, setSelectedUniversity] = useState('all');
  const [selectedCollege, setSelectedCollege] = useState('all');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedOrgStatus, setSelectedOrgStatus] = useState('all');
  const [selectedAgentType, setSelectedAgentType] = useState('all');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const [documentSearchQuery, setDocumentSearchQuery] = useState('');
  const [hasDocumentSearched, setHasDocumentSearched] = useState(false);
  const [isDocumentUploadDialogOpen, setIsDocumentUploadDialogOpen] = useState(false);
  const [selectedDocumentCategory, setSelectedDocumentCategory] = useState('all');
  const [isDocumentDetailDialogOpen, setIsDocumentDetailDialogOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<any>(null);
  const [isDeleteDocumentDialogOpen, setIsDeleteDocumentDialogOpen] = useState(false);
  const [selectedDocumentType, setSelectedDocumentType] = useState('all');
  const [selectedDocumentPeriod, setSelectedDocumentPeriod] = useState('all');
  const [isNewCategoryDialogOpen, setIsNewCategoryDialogOpen] = useState(false);

  // IconChangeModal states (새로운 모달 시스템)
  const [showIconChangeModal, setShowIconChangeModal] = useState(false);
  const [selectedAgentForIconChange, setSelectedAgentForIconChange] = useState<Agent | null>(null);
  

  

  
  // 조직 편집 관련 상태
  const [isOrgCategoryEditDialogOpen, setIsOrgCategoryEditDialogOpen] = useState(false);
  const [editingOrgCategory, setEditingOrgCategory] = useState<any>(null);
  

  
  // 문서 상세 팝업 상태 - 중복 제거됨 (위에서 이미 선언됨)
  const [selectedDocumentAgents, setSelectedDocumentAgents] = useState<string[]>([]);
  const [connectedAgentsList, setConnectedAgentsList] = useState<number[]>([]);
  
  // 문서 편집 상태
  const [editingDocumentStatus, setEditingDocumentStatus] = useState<string>('active');
  const [editingDocumentType, setEditingDocumentType] = useState<string>('기타');
  const [editingDocumentDescription, setEditingDocumentDescription] = useState<string>('');
  const [editingDocumentVisibility, setEditingDocumentVisibility] = useState<boolean>(true);
  
  // 문서 상세 팝업 필터 상태
  const [selectedAgentManager, setSelectedAgentManager] = useState('');
  const [selectedAgentStatus, setSelectedAgentStatus] = useState('');
  const [tokenPeriod, setTokenPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'all'>('daily');
  const [agentSortField, setAgentSortField] = useState<string>('name');
  const [agentSortDirection, setAgentSortDirection] = useState<'asc' | 'desc'>('asc');
  const [documentSortField, setDocumentSortField] = useState<string>('name');
  const [documentSortDirection, setDocumentSortDirection] = useState<'asc' | 'desc'>('asc');
  const [organizationSortField, setOrganizationSortField] = useState<string>('upperCategory');
  const [organizationSortDirection, setOrganizationSortDirection] = useState<'asc' | 'desc'>('asc');
  
  // 문서 상세 팝업 조직 필터 상태
  const [selectedDocumentUpperCategory, setSelectedDocumentUpperCategory] = useState('');
  const [selectedDocumentLowerCategory, setSelectedDocumentLowerCategory] = useState('');
  const [selectedDocumentDetailCategory, setSelectedDocumentDetailCategory] = useState('');
  const [selectedDocumentAgentType, setSelectedDocumentAgentType] = useState('');
  const [documentAgentSearchQuery, setDocumentAgentSearchQuery] = useState('');
  
  // 문서 업로드 관련 상태
  const [selectedDocumentFile, setSelectedDocumentFile] = useState<File | null>(null);
  const [selectedDocumentFiles, setSelectedDocumentFiles] = useState<File[]>([]);
  const [documentUploadProgress, setDocumentUploadProgress] = useState(0);
  const [isDocumentUploading, setIsDocumentUploading] = useState(false);
  const [documentVisibility, setDocumentVisibility] = useState(true);
  const [documentUploadType, setDocumentUploadType] = useState<string>('기타');
  const [documentUploadDescription, setDocumentUploadDescription] = useState<string>('');
  
  // 사용자 파일 업로드 관련 상태
  const [selectedUserFiles, setSelectedUserFiles] = useState<File[]>([]);
  const [isFileUploadDialogOpen, setIsFileUploadDialogOpen] = useState(false);
  const [isUserFileUploading, setIsUserFileUploading] = useState(false);
  const [userFileUploadProgress, setUserFileUploadProgress] = useState(0);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [sendWelcome, setSendWelcome] = useState(false);

  const userFileInputRef = useRef<HTMLInputElement>(null);
  
  // 에이전트 파일 업로드 관련 상태
  const [isAgentFileUploadModalOpen, setIsAgentFileUploadModalOpen] = useState(false);

  // Organization category upload states
  const [isOrgCategoryUploadDialogOpen, setIsOrgCategoryUploadDialogOpen] = useState(false);
  const [selectedOrgCategoryFiles, setSelectedOrgCategoryFiles] = useState<File[]>([]);
  const [isOrgCategoryUploading, setIsOrgCategoryUploading] = useState(false);
  const [orgCategoryUploadProgress, setOrgCategoryUploadProgress] = useState(0);
  const [orgOverwriteExisting, setOrgOverwriteExisting] = useState(false);

  const orgCategoryFileInputRef = useRef<HTMLInputElement>(null);
  
  // 파일 입력 참조
  const fileInputRef = useRef<HTMLInputElement>(null);
  const agentFileInputRef = useRef<HTMLInputElement>(null);
  
  // 에이전트 생성 탭 상태
  type AgentCreationTab = 'basic' | 'persona' | 'model' | 'upload' | 'sharing' | 'managers';
  
  // 관리자 선정 상태
  type ManagerInfo = {
    id: string;
    name: string;
    email: string;
    upperCategory: string;
    lowerCategory: string;
    role?: string;
  };
  const [selectedAgentManagers, setSelectedAgentManagers] = useState<ManagerInfo[]>([]);
  const [selectedDocumentManagers, setSelectedDocumentManagers] = useState<ManagerInfo[]>([]);
  const [selectedQaManagers, setSelectedQaManagers] = useState<ManagerInfo[]>([]);
  
  // 관리자 탭 상태 추적

  
  // 새 사용자 생성 폼의 동적 소속 정보 상태
  const [newUserAffiliations, setNewUserAffiliations] = useState([
    { upperCategory: '', lowerCategory: '', detailCategory: '', position: '', organizationName: '' }
  ]);

  // 사용자 편집 폼의 동적 소속 정보 상태
  const [userEditAffiliations, setUserEditAffiliations] = useState([
    { upperCategory: '', lowerCategory: '', detailCategory: '', position: '', organizationName: '' }
  ]);

  // 새 사용자 소속 정보 추가 함수 (최대 3개)
  const addNewUserAffiliation = () => {
    if (newUserAffiliations.length < 3) {
      setNewUserAffiliations(prev => [
        ...prev,
        { upperCategory: '', lowerCategory: '', detailCategory: '', position: '', organizationName: '' }
      ]);
    }
  };

  // 새 사용자 소속 정보 삭제 함수
  const removeNewUserAffiliation = (index: number) => {
    if (newUserAffiliations.length > 1) {
      setNewUserAffiliations(prev => prev.filter((_, i) => i !== index));
    }
  };

  // 새 사용자 소속 정보 업데이트 함수
  const updateNewUserAffiliation = (index: number, field: string, value: string) => {
    setNewUserAffiliations(prev => prev.map((affiliation, i) => 
      i === index ? { ...affiliation, [field]: value } : affiliation
    ));
  };

  // 사용자 편집 소속 정보 추가 함수 (최대 3개)
  const addUserEditAffiliation = () => {
    if (userEditAffiliations.length < 3) {
      setUserEditAffiliations(prev => [
        ...prev,
        { upperCategory: '', lowerCategory: '', detailCategory: '', position: '', organizationName: '' }
      ]);
    }
  };

  // 사용자 편집 소속 정보 삭제 함수
  const removeUserEditAffiliation = (index: number) => {
    if (userEditAffiliations.length > 1) {
      setUserEditAffiliations(prev => prev.filter((_, i) => i !== index));
    }
  };

  // 사용자 편집 소속 정보 업데이트 함수
  const updateUserEditAffiliation = (index: number, field: string, value: string) => {
    setUserEditAffiliations(prev => prev.map((affiliation, i) => 
      i === index ? { ...affiliation, [field]: value } : affiliation
    ));
  };
  
  // 관리자 검색 상태
  const [managerSearchQuery, setManagerSearchQuery] = useState('');
  const [managerFilterUpperCategory, setManagerFilterUpperCategory] = useState('all');
  const [managerFilterLowerCategory, setManagerFilterLowerCategory] = useState('all');
  const [managerFilterDetailCategory, setManagerFilterDetailCategory] = useState('all');
  const [managerFilterStatus, setManagerFilterStatus] = useState('all');
  const [managerFilterSystemRole, setManagerFilterSystemRole] = useState('all');
  const [managerCurrentPage, setManagerCurrentPage] = useState(1);
  const [managerItemsPerPage] = useState(10);

  // 관리자 검색 상태 초기화 함수
  const resetManagerSearchState = () => {
    setManagerSearchQuery('');
    setManagerFilterUpperCategory('all');
    setManagerFilterLowerCategory('all');
    setManagerFilterDetailCategory('all');
    setManagerFilterStatus('all');
    setManagerFilterSystemRole('all');
    setManagerCurrentPage(1);
  };



  // ManagerSelector 컴포넌트
  function ManagerSelector({ 
    selectedManagers, 
    onManagerSelect, 
    searchQuery, 
    onSearchQueryChange, 
    filterUpperCategory, 
    onFilterUpperCategoryChange, 
    filterLowerCategory, 
    onFilterLowerCategoryChange, 
    filterDetailCategory, 
    onFilterDetailCategoryChange 
  }: {
    selectedManagers: ManagerInfo[];
    onManagerSelect: (manager: ManagerInfo) => void;
    searchQuery: string;
    onSearchQueryChange: (query: string) => void;
    filterUpperCategory: string;
    onFilterUpperCategoryChange: (category: string) => void;
    filterLowerCategory: string;
    onFilterLowerCategoryChange: (category: string) => void;
    filterDetailCategory: string;
    onFilterDetailCategoryChange: (category: string) => void;
  }) {
    const filteredUsers = users?.filter((user: any) => {
      const matchesSearch = !searchQuery || 
        user.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.username?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesUpperCategory = !filterUpperCategory || filterUpperCategory === 'all' || filterUpperCategory === '' || 
        user.upperCategory === filterUpperCategory;
      const matchesLowerCategory = !filterLowerCategory || filterLowerCategory === 'all' || filterLowerCategory === '' || 
        user.lowerCategory === filterLowerCategory;
      const matchesDetailCategory = !filterDetailCategory || filterDetailCategory === 'all' || filterDetailCategory === '' || 
        user.detailCategory === filterDetailCategory;
        
      return matchesSearch && matchesUpperCategory && matchesLowerCategory && matchesDetailCategory;
    }) || [];

    return (
      <div className="space-y-3">
        {/* 검색 필터 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input
            placeholder="이름 또는 ID로 검색"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            className="text-sm"
          />
          <Select value={filterUpperCategory} onValueChange={onFilterUpperCategoryChange}>
            <SelectTrigger className="text-sm">
              <SelectValue placeholder="상위 조직" />
            </SelectTrigger>
            <SelectContent className="z-[10000]">
              <SelectItem value="all">전체</SelectItem>
              {getUpperCategories().map((cat) => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        {/* 사용자 목록 */}
        <div className="max-h-40 overflow-y-auto border border-gray-200 rounded">
          {filteredUsers.length > 0 ? (
            <div className="divide-y divide-gray-200">
              {filteredUsers.slice(0, 10).map((user: any) => (
                <div
                  key={user.id}
                  className="p-3 hover:bg-gray-50 cursor-pointer flex justify-between items-center"
                  onClick={() => onManagerSelect({
                    id: user.id,
                    name: user.fullName || user.username,
                    email: user.email || `${user.username}@university.ac.kr`,
                    upperCategory: user.upperCategory || '',
                    lowerCategory: user.lowerCategory || ''
                  })}
                >
                  <div>
                    <div className="font-medium text-sm">{user.fullName || user.username}</div>
                    <div className="text-xs text-gray-500">{user.upperCategory} {user.lowerCategory && `> ${user.lowerCategory}`}</div>
                  </div>
                  <button
                    type="button"
                    className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded hover:bg-blue-200"
                  >
                    {t('org.select')}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 text-center text-sm text-gray-500">
              {t('admin.noQuestionData')}
            </div>
          )}
        </div>
      </div>
    );
  }
  
  // 공유 설정 상태
  const [selectedGroups, setSelectedGroups] = useState<Array<{id: string, upperCategory: string, lowerCategory?: string, detailCategory?: string}>>([]);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  // userFilterSearchQuery 등 중복 제거됨 (위에서 이미 선언됨)
  
  // 조직 선택 상태
  const [selectedUpperCategory, setSelectedUpperCategory] = useState<string>('');
  const [selectedLowerCategory, setSelectedLowerCategory] = useState<string>('');
  const [selectedDetailCategory, setSelectedDetailCategory] = useState<string>('');
  
  // 파일 업로드 상태
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [documentType, setDocumentType] = useState<string>('');
  
  // 에이전트 파일 업로드 상태
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [agentDocumentType, setAgentDocumentType] = useState<string>('기타');
  const [agentDocumentDescription, setAgentDocumentDescription] = useState<string>('');
  const [agentDocumentVisible, setAgentDocumentVisible] = useState<boolean>(true);
  const [isAgentFileUploading, setIsAgentFileUploading] = useState(false);
  const [agentFileUploadProgress, setAgentFileUploadProgress] = useState(0);
  const [uploadedAgentDocuments, setUploadedAgentDocuments] = useState<{
    id: string | number;
    originalName: string;
    type: string;
    description: string;
    visible: boolean;
    uploadDate: string;
    size: number;
    status?: string;
  }[]>([]);
  
  // 공유 설정 상태
  const [sharingMode, setSharingMode] = useState<'organization' | 'group' | 'user' | 'private'>('organization');
  const [sharingGroups, setSharingGroups] = useState<Array<{upperCategory: string, lowerCategory: string, detailCategory: string}>>([]);
  
  // 조직 필터링 함수들 - 조직 데이터 사용
  const getUpperCategories = () => {
    console.log('Getting upper categories, organizations:', organizations);
    if (!organizations) return [];
    const unique = Array.from(new Set(organizations.map((org: any) => org.upperCategory).filter(Boolean)));
    console.log('Upper categories found:', unique);
    return unique.sort();
  };
  
  const getLowerCategories = (upperCategory: string) => {
    console.log('Getting lower categories for:', upperCategory, 'organizations:', organizations);
    if (!organizations || !upperCategory) return [];
    const filtered = organizations.filter((org: any) => org.upperCategory === upperCategory);
    const unique = Array.from(new Set(filtered.map((org: any) => org.lowerCategory).filter(Boolean)));
    console.log('Lower categories found:', unique);
    return unique.sort();
  };
  
  const getDetailCategories = (upperCategory: string, lowerCategory?: string) => {
    console.log('Getting detail categories for:', upperCategory, lowerCategory, 'organizations:', organizations);
    if (!organizations || !upperCategory) return [];
    const filtered = organizations.filter((org: any) => 
      org.upperCategory === upperCategory && 
      (!lowerCategory || org.lowerCategory === lowerCategory)
    );
    const unique = Array.from(new Set(filtered.map((org: any) => org.detailCategory).filter(Boolean)));
    console.log('Detail categories found:', unique);
    return unique.sort();
  };
  
  const { toast } = useToast();

  // Move organization-dependent calculations after useQuery declarations

  // 레거시 상수들 (삭제된 중복 상태 변수들을 위한 호환성 유지)
  const usersPerPage = 15;

  // 통계 데이터 조회
  const { data: stats } = useQuery<SystemStats>({
    queryKey: ['/api/admin/stats'],
    queryFn: async () => {
      const response = await fetch('/api/admin/stats');
      if (!response.ok) throw new Error('Failed to fetch stats');
      return response.json();
    }
  });

  // 조직 목록 조회
  const { data: organizations = [], refetch: refetchOrganizations } = useQuery<any[]>({
    queryKey: ['/api/admin/organizations'],
    queryFn: async () => {
      const response = await fetch('/api/admin/organizations');
      if (!response.ok) throw new Error('Failed to fetch organizations');
      return response.json();
    }
  });

  // 사용자 목록 조회
  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['/api/admin/users'],
    queryFn: async () => {
      const response = await fetch('/api/admin/users');
      if (!response.ok) throw new Error('Failed to fetch users');
      return response.json();
    }
  });

  // 사용자 상태 목록 조회
  const { data: userStatuses = [] } = useQuery<string[]>({
    queryKey: ['/api/admin/user-statuses'],
    queryFn: async () => {
      const response = await fetch('/api/admin/user-statuses');
      if (!response.ok) throw new Error('Failed to fetch user statuses');
      return response.json();
    }
  });

  // 사용자 정렬 함수
  const handleUserSort = (field: string) => {
    if (userSortField === field) {
      setUserSortDirection(userSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setUserSortField(field);
      setUserSortDirection('asc');
    }
  };

  // 정렬된 사용자 목록
  const sortedUsers = useMemo(() => {
    if (!users) return [];
    
    return [...users].sort((a, b) => {
      let aValue: any = '';
      let bValue: any = '';
      
      switch (userSortField) {
        case 'name':
          aValue = (a as any).name || `${a.firstName || ''} ${a.lastName || ''}`.trim();
          bValue = (b as any).name || `${b.firstName || ''} ${b.lastName || ''}`.trim();
          break;
        case 'email':
          aValue = a.email || '';
          bValue = b.email || '';
          break;
        case 'role':
          aValue = a.role || '';
          bValue = b.role || '';
          break;
        case 'status':
          aValue = (a as any).status || 'active';
          bValue = (b as any).status || 'active';
          break;
        case 'createdAt':
          aValue = new Date(a.createdAt || 0);
          bValue = new Date(b.createdAt || 0);
          break;
        case 'upperCategory':
          aValue = (a as any).upperCategory || '';
          bValue = (b as any).upperCategory || '';
          break;
        default:
          return 0;
      }
      
      if (aValue < bValue) return userSortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return userSortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [users, userSortField, userSortDirection]);

  // 필터링된 사용자 목록 (검색 및 조직 필터 적용)
  const filteredSortedUsers = useMemo(() => {
    if (!sortedUsers || !hasSearched) return [];
    
    return sortedUsers.filter((user: any) => {
      const matchesSearch = !userSearchQuery || 
        user.username?.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
        (user as any).name?.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
        user.email?.toLowerCase().includes(userSearchQuery.toLowerCase());
      
      const matchesUpperCategory = !selectedUniversity || selectedUniversity === 'all' || 
        (user as any).upperCategory === selectedUniversity;
      const matchesLowerCategory = !selectedCollege || selectedCollege === 'all' || 
        (user as any).lowerCategory === selectedCollege;
      const matchesDetailCategory = !selectedDepartment || selectedDepartment === 'all' || 
        (user as any).detailCategory === selectedDepartment;
      
      return matchesSearch && matchesUpperCategory && matchesLowerCategory && matchesDetailCategory;
    });
  }, [sortedUsers, hasSearched, userSearchQuery, selectedUniversity, selectedCollege, selectedDepartment]);

  // 사용자 페이지네이션 계산
  const totalUserPages = Math.ceil(filteredSortedUsers.length / ITEMS_PER_PAGE);
  const userStartIndex = (userCurrentPage - 1) * ITEMS_PER_PAGE;
  const userEndIndex = userStartIndex + ITEMS_PER_PAGE;
  const paginatedUsers = filteredSortedUsers.slice(userStartIndex, userEndIndex);

  // 사용자 데이터가 로드되면 자동으로 검색 상태를 true로 설정
  React.useEffect(() => {
    if (users && users.length > 0 && !hasSearched) {
      setHasSearched(true);
    }
  }, [users, hasSearched]);

  // 문서 상세 팝업이 열릴 때 기존 연결된 에이전트들 로드 - 안전한 방식으로 처리
  React.useEffect(() => {
    if (documentDetailData) {
      // 문서 상세 팝업이 처음 열릴 때 빈 배열로 초기화
      setConnectedAgentsList([]);
    }
  }, [documentDetailData]);

  // Move this after organizations is declared via useQuery

  // 샘플 토큰 데이터 생성 (146개 질문응답 데이터 기반)
  const sampleTokenData = useMemo(() => {
    if (!agents) return [];
    
    const qaQuestions = [
      "입학 절차에 대해 알려주세요", "장학금 신청 방법이 궁금합니다", "학과 커리큘럼에 대해 설명해주세요", "졸업 요건이 무엇인가요?",
      "동아리 활동에 대해 알려주세요", "기숙사 신청은 어떻게 하나요?", "교환학생 프로그램이 있나요?", "취업 지원 서비스는 무엇이 있나요?",
      "도서관 이용 시간을 알려주세요", "수강신청 방법에 대해 설명해주세요", "학비 납부 일정을 알려주세요", "휴학 신청은 어떻게 하나요?",
      "연구실 참여 방법을 알려주세요", "인턴십 프로그램이 있나요?", "학점 인정 기준이 궁금합니다", "전공 선택은 언제 하나요?",
      "복수전공 신청 방법을 알려주세요", "부전공 이수 요건이 무엇인가요?", "교직 과정은 어떻게 신청하나요?", "외국어 시험 면제 조건이 있나요?",
      "졸업논문 작성 가이드라인을 알려주세요", "성적 이의신청은 어떻게 하나요?", "학사경고 해제 방법이 궁금합니다", "재수강 신청 절차를 알려주세요",
      "학점 포기는 어떻게 하나요?", "전과 신청 조건이 무엇인가요?", "학사 일정표를 확인하고 싶습니다", "수업료 감면 혜택이 있나요?",
      "국가장학금 신청 방법을 알려주세요", "교내 장학금 종류가 궁금합니다", "근로장학생 모집 공고는 언제 나오나요?", "해외연수 프로그램에 대해 알려주세요",
      "교환학생 선발 기준이 무엇인가요?", "어학연수 지원 제도가 있나요?", "창업 지원 프로그램을 소개해주세요", "취업 상담은 어디서 받을 수 있나요?",
      "진로 탐색 프로그램이 있나요?", "자격증 취득 지원 제도를 알려주세요", "온라인 강의 수강 방법이 궁금합니다", "출석 인정 기준을 알려주세요",
      "강의 평가는 언제 실시하나요?", "수업 변경 신청은 어떻게 하나요?", "계절학기 신청 방법을 알려주세요", "학위수여식은 언제 열리나요?",
      "졸업앨범 주문은 어떻게 하나요?", "학생증 재발급 방법을 알려주세요", "주차장 이용 방법이 궁금합니다", "체육시설 사용 안내를 알려주세요",
      "동아리 창설 절차가 궁금합니다", "학생회 선거는 언제 열리나요?", "학과 행사 일정을 확인하고 싶습니다", "축제 참가 방법을 알려주세요"
    ];

    // 더 많은 질문을 추가하여 146개 달성
    for (let i = qaQuestions.length; i < 146; i++) {
      qaQuestions.push(`대학 생활 관련 질문 ${i + 1}`);
    }

    const models = ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"];
    const tokenData: TokenUsage[] = [];
    
    // 146개 질문응답 데이터를 기반으로 토큰 데이터 생성
    qaQuestions.forEach((question, index) => {
      const agentIndex = index % agents.length;
      const agent = agents[agentIndex];
      const model = models[index % models.length];
      
      // 토큰 사용량 계산 (질문 길이와 모델에 따라 다르게)
      const baseTokens = question.length * 2;
      const inputTokens = Math.floor(baseTokens + Math.random() * 200 + 100);
      const outputTokens = Math.floor(inputTokens * 0.3 + Math.random() * 150);
      const indexTokens = Math.floor(Math.random() * 100 + 50);
      const preprocessingTokens = Math.floor(Math.random() * 80 + 20);
      
      const now = new Date();
      const daysAgo = Math.floor(Math.random() * 30); // 최근 30일 내
      const timestamp = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
      
      const orgIndex = index % (organizations?.length || 1);
      const org = organizations?.[orgIndex];

      // 사용자 정보 생성 (실제 사용자 중 랜덤 선택)
      const userIndex = index % (users?.length || 1);
      const selectedUser = users?.[userIndex] || users?.[0];
      
      tokenData.push({
        id: index + 1, // For conversation lookup
        timestamp: timestamp.toISOString(),
        agentName: agent.name,
        question,
        model,
        inputTokens,
        outputTokens,
        indexTokens,
        preprocessingTokens,
        totalTokens: inputTokens + outputTokens + indexTokens + preprocessingTokens,
        upperCategory: org?.upperCategory,
        lowerCategory: org?.lowerCategory,
        detailCategory: org?.detailCategory,
        // 기본 정보 섹션용 추가 필드들
        userName: selectedUser ? `${selectedUser.firstName || ''} ${selectedUser.lastName || ''}`.trim() || selectedUser.username : '사용자',
        userUpperCategory: selectedUser?.upperCategory || org?.upperCategory || '대학본부',
        userLowerCategory: selectedUser?.lowerCategory || org?.lowerCategory || '총장실',
        userDetailCategory: selectedUser?.detailCategory || org?.detailCategory || '총장비서실',
        llmModel: model,
        responseTime: ((index * 137) % 240 + 10) / 100, // 0.1 ~ 2.5초 일관된 응답시간
        estimatedCost: Math.round((inputTokens + outputTokens + indexTokens + preprocessingTokens) * 0.087)
      });
    });

    return tokenData.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [agents, organizations, users]);

  // 토큰 데이터 필터링
  const filteredTokenData = useMemo(() => {
    let filtered = [...sampleTokenData];

    // 기간 필터링
    const now = new Date();
    switch (tokenPeriodFilter) {
      case 'today':
        filtered = filtered.filter(token => {
          const tokenDate = new Date(token.timestamp);
          return tokenDate.toDateString() === now.toDateString();
        });
        break;
      case 'week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        filtered = filtered.filter(token => new Date(token.timestamp) >= weekAgo);
        break;
      case 'month':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        filtered = filtered.filter(token => new Date(token.timestamp) >= monthAgo);
        break;
      case 'quarter':
        const quarterAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        filtered = filtered.filter(token => new Date(token.timestamp) >= quarterAgo);
        break;
    }

    // 조직 필터링
    if (tokenUpperCategoryFilter !== 'all') {
      filtered = filtered.filter(token => token.upperCategory === tokenUpperCategoryFilter);
    }
    if (tokenLowerCategoryFilter !== 'all') {
      filtered = filtered.filter(token => token.lowerCategory === tokenLowerCategoryFilter);
    }
    if (tokenDetailCategoryFilter !== 'all') {
      filtered = filtered.filter(token => token.detailCategory === tokenDetailCategoryFilter);
    }

    // 키워드 필터링
    if (tokenKeywordFilter.trim()) {
      const keyword = tokenKeywordFilter.toLowerCase();
      filtered = filtered.filter(token => 
        token.agentName.toLowerCase().includes(keyword) ||
        token.question.toLowerCase().includes(keyword)
      );
    }

    // 모델 필터링
    if (tokenModelFilter !== 'all') {
      filtered = filtered.filter(token => token.model === tokenModelFilter);
    }

    // 정렬
    if (tokenSortField) {
      filtered.sort((a, b) => {
        let aValue: any = a[tokenSortField as keyof TokenUsage];
        let bValue: any = b[tokenSortField as keyof TokenUsage];
        
        if (typeof aValue === 'number' && typeof bValue === 'number') {
          return tokenSortDirection === 'asc' ? aValue - bValue : bValue - aValue;
        }
        
        // 문자열이나 다른 타입의 경우
        if (tokenSortDirection === 'asc') {
          return aValue > bValue ? 1 : -1;
        }
        return aValue < bValue ? 1 : -1;
      });
    }

    return filtered;
  }, [sampleTokenData, tokenPeriodFilter, tokenUpperCategoryFilter, tokenLowerCategoryFilter, tokenDetailCategoryFilter, tokenKeywordFilter, tokenModelFilter, tokenSortField, tokenSortDirection]);

  // 토큰 사용량 통계 계산
  const tokenStats = useMemo(() => {
    const totalTokens = filteredTokenData.reduce((sum, token) => sum + token.totalTokens, 0);
    const dailyAverage = Math.round(totalTokens / 30); // 30일 평균
    const estimatedCost = Math.round(totalTokens * 0.087); // 토큰당 약 0.087원 가정 (₩127,000 / 146만 토큰)
    
    return {
      monthly: totalTokens,
      dailyAverage,
      estimatedCost
    };
  }, [filteredTokenData]);

  // 토큰 데이터 페이지네이션 (통일된 15개 항목 페이지네이션)
  const tokenTotalPages = Math.ceil(filteredTokenData.length / ITEMS_PER_PAGE);
  const tokenStartIndex = (tokenCurrentPage - 1) * ITEMS_PER_PAGE;
  const tokenEndIndex = tokenStartIndex + ITEMS_PER_PAGE;
  const paginatedTokenData = filteredTokenData.slice(tokenStartIndex, tokenEndIndex);

  // filteredUsers 별칭 정의 (기존 코드 호환성을 위해)
  const filteredUsers = filteredSortedUsers;

  // 관리자 선정용 사용자 필터링 (관리자 권한을 가진 사용자만)
  const filteredManagerUsers = useMemo(() => {
    if (!allManagers) return [];
    
    return allManagers.filter(user => {
      // 검색어 필터링
      const matchesSearch = !managerSearchQuery || 
        (user as any).name?.toLowerCase().includes(managerSearchQuery.toLowerCase()) ||
        user.id?.toLowerCase().includes(managerSearchQuery.toLowerCase()) ||
        user.email?.toLowerCase().includes(managerSearchQuery.toLowerCase());
      
      // 조직 필터링
      const matchesUpper = !managerFilterUpperCategory || managerFilterUpperCategory === "all" || 
        (user as any).upperCategory === managerFilterUpperCategory;
      const matchesLower = !managerFilterLowerCategory || managerFilterLowerCategory === "all" || 
        (user as any).lowerCategory === managerFilterLowerCategory;
      const matchesDetail = !managerFilterDetailCategory || managerFilterDetailCategory === "all" || 
        (user as any).detailCategory === managerFilterDetailCategory;
      
      // 상태 필터링
      const matchesStatus = managerFilterStatus === "all" || 
        (managerFilterStatus === "active" && (user as any).status === "활성") ||
        (managerFilterStatus === "inactive" && (user as any).status === "비활성");
      
      // 시스템 역할 필터링
      const matchesSystemRole = managerFilterSystemRole === "all" || 
        (user as any).systemRole === managerFilterSystemRole;
      
      return matchesSearch && matchesUpper && matchesLower && matchesDetail && matchesStatus && matchesSystemRole;
    });
  }, [allManagers, managerSearchQuery, managerFilterUpperCategory, managerFilterLowerCategory, managerFilterDetailCategory, managerFilterStatus, managerFilterSystemRole]);

  // 관리자 사용자 페이지네이션
  const paginatedManagerUsers = useMemo(() => {
    const startIndex = (managerCurrentPage - 1) * managerItemsPerPage;
    const endIndex = startIndex + managerItemsPerPage;
    return filteredManagerUsers.slice(startIndex, endIndex);
  }, [filteredManagerUsers, managerCurrentPage, managerItemsPerPage]);

  // 관리자 총 페이지 수
  const totalManagerPages = Math.ceil(filteredManagerUsers.length / managerItemsPerPage);

  // 사용자 선택 핸들러
  const handleUserSelect = (user: User, managerType: 'agent' | 'document' | 'qa') => {
    const userInfo: ManagerInfo = {
      id: user.id,
      name: (user as any).name || user.id,
      role: user.role,
      email: user.email || '',
      upperCategory: (user as any).upperCategory || '',
      lowerCategory: (user as any).lowerCategory || ''
    };
    
    switch (managerType) {
      case 'agent':
        if (selectedAgentManagers.length < 3 && !selectedAgentManagers.some(m => m.id === user.id)) {
          setSelectedAgentManagers([...selectedAgentManagers, userInfo]);
        }
        break;
      case 'document':
        if (selectedDocumentManagers.length < 3 && !selectedDocumentManagers.some(m => m.id === user.id)) {
          setSelectedDocumentManagers([...selectedDocumentManagers, userInfo]);
        }
        break;
      case 'qa':
        if (selectedQaManagers.length < 3 && !selectedQaManagers.some(m => m.id === user.id)) {
          setSelectedQaManagers([...selectedQaManagers, userInfo]);
        }
        break;
    }
  };

  const iconMap = {
    User,
    GraduationCap,
    BookOpen,
    Shield,
    Brain,
    Zap,
    Target,
    Coffee,
    Music,
    Heart
  };

  // 시스템 역할이 "마스터 관리자" 또는 "에이전트 관리자"인 사용자만 필터링
  const managers = useMemo(() => {
    if (!users) return [];
    return users.filter(user => 
      user.role === 'master_admin' || user.role === 'agent_admin'
    );
  }, [users]);



  // 문서 목록 조회
  const { data: documentList } = useQuery<any[]>({
    queryKey: ['/api/admin/documents'],
    queryFn: async () => {
      const response = await fetch('/api/admin/documents');
      if (!response.ok) throw new Error('Failed to fetch documents');
      return response.json();
    }
  });

  // 사용자 파일 조회
  const { data: userFiles = [], refetch: refetchUserFiles } = useQuery({
    queryKey: ['/api/admin/user-files'],
    queryFn: async () => {
      const response = await fetch('/api/admin/user-files');
      if (!response.ok) throw new Error('Failed to fetch user files');
      return response.json();
    }
  });

  // 업로드된 조직 파일 목록 조회
  const { data: uploadedOrgFiles = [], refetch: refetchOrgFiles } = useQuery<any[]>({
    queryKey: ['/api/admin/organization-files'],
    queryFn: async () => {
      const response = await fetch('/api/admin/organization-files', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      if (!response.ok) return [];
      return response.json();
    }
  });

  // 고유한 상위 카테고리 추출 (API data 사용) - moved after useQuery
  const uniqueUpperCategories = useMemo(() => {
    const categories = Array.from(new Set((organizations || []).map(org => org.upperCategory).filter(Boolean)));
    console.log('Unique upper categories:', categories);
    return categories.sort();
  }, [organizations]);

  // 선택된 상위 카테고리에 따른 하위 카테고리 필터링
  const filteredLowerCategories = useMemo(() => {
    if (selectedUniversity === 'all') {
      const categories = Array.from(new Set((organizations || []).map(org => org.lowerCategory).filter(Boolean)));
      console.log('All lower categories:', categories);
      return categories.sort();
    }
    const categories = Array.from(new Set((organizations || [])
      .filter(org => org.upperCategory === selectedUniversity)
      .map(org => org.lowerCategory).filter(Boolean)));
    console.log('Filtered lower categories for', selectedUniversity, ':', categories);
    return categories.sort();
  }, [selectedUniversity, organizations]);

  // 선택된 상위/하위 카테고리에 따른 세부 카테고리 필터링
  const filteredDetailCategories = useMemo(() => {
    if (selectedUniversity === 'all' || selectedCollege === 'all') {
      if (selectedUniversity === 'all' && selectedCollege === 'all') {
        const categories = Array.from(new Set((organizations || []).map(org => org.detailCategory).filter(Boolean)));
        return categories.sort();
      }
      return [];
    }
    let filtered = organizations || [];
    if (selectedUniversity !== 'all') {
      filtered = filtered.filter(org => org.upperCategory === selectedUniversity);
    }
    if (selectedCollege !== 'all') {
      filtered = filtered.filter(org => org.lowerCategory === selectedCollege);
    }
    const categories = Array.from(new Set(filtered.map(org => org.detailCategory).filter(Boolean)));
    console.log('Filtered detail categories:', categories);
    return categories.sort();
  }, [selectedUniversity, selectedCollege, organizations]);

  // 조직 계층 구조 생성 (NewUserForm에서 사용)
  const organizationHierarchy = useMemo(() => {
    if (!organizations) return {};
    
    const hierarchy: any = {};
    
    organizations.forEach(org => {
      if (org.upperCategory) {
        if (!hierarchy[org.upperCategory]) {
          hierarchy[org.upperCategory] = {};
        }
        
        if (org.lowerCategory) {
          if (!hierarchy[org.upperCategory][org.lowerCategory]) {
            hierarchy[org.upperCategory][org.lowerCategory] = [];
          }
          
          if (org.detailCategory && !hierarchy[org.upperCategory][org.lowerCategory].includes(org.detailCategory)) {
            hierarchy[org.upperCategory][org.lowerCategory].push(org.detailCategory);
          }
        }
      }
    });
    
    return hierarchy;
  }, [organizations]);

  // 토큰 관리 섹션 전용 필터링 로직
  const filteredTokenLowerCategories = useMemo(() => {
    if (tokenUpperCategoryFilter === 'all') {
      const categories = Array.from(new Set((organizations || []).map(org => org.lowerCategory).filter(Boolean)));
      return categories.sort();
    }
    const categories = Array.from(new Set((organizations || [])
      .filter(org => org.upperCategory === tokenUpperCategoryFilter)
      .map(org => org.lowerCategory).filter(Boolean)));
    return categories.sort();
  }, [tokenUpperCategoryFilter, organizations]);

  const filteredTokenDetailCategories = useMemo(() => {
    if (tokenUpperCategoryFilter === 'all' || tokenLowerCategoryFilter === 'all') {
      if (tokenUpperCategoryFilter === 'all' && tokenLowerCategoryFilter === 'all') {
        const categories = Array.from(new Set((organizations || []).map(org => org.detailCategory).filter(Boolean)));
        return categories.sort();
      }
      return [];
    }
    let filtered = organizations || [];
    if (tokenUpperCategoryFilter !== 'all') {
      filtered = filtered.filter(org => org.upperCategory === tokenUpperCategoryFilter);
    }
    if (tokenLowerCategoryFilter !== 'all') {
      filtered = filtered.filter(org => org.lowerCategory === tokenLowerCategoryFilter);
    }
    const categories = Array.from(new Set(filtered.map(org => org.detailCategory).filter(Boolean)));
    return categories.sort();
  }, [tokenUpperCategoryFilter, tokenLowerCategoryFilter, organizations]);

  // Q&A 로그 섹션 전용 조직 필터링 로직
  const qaUniqueUpperCategories = useMemo(() => {
    const categories = Array.from(new Set((organizations || []).map(org => org.upperCategory).filter(Boolean)));
    return categories.sort();
  }, [organizations]);

  const qaFilteredLowerCategories = useMemo(() => {
    if (qaSelectedUpperCategory === 'all') {
      const categories = Array.from(new Set((organizations || []).map(org => org.lowerCategory).filter(Boolean)));
      return categories.sort();
    }
    const categories = Array.from(new Set((organizations || [])
      .filter(org => org.upperCategory === qaSelectedUpperCategory)
      .map(org => org.lowerCategory).filter(Boolean)));
    return categories.sort();
  }, [qaSelectedUpperCategory, organizations]);

  const qaFilteredDetailCategories = useMemo(() => {
    if (qaSelectedUpperCategory === 'all' || qaSelectedLowerCategory === 'all') {
      if (qaSelectedUpperCategory === 'all' && qaSelectedLowerCategory === 'all') {
        const categories = Array.from(new Set((organizations || []).map(org => org.detailCategory).filter(Boolean)));
        return categories.sort();
      }
      return [];
    }
    let filtered = organizations || [];
    if (qaSelectedUpperCategory !== 'all') {
      filtered = filtered.filter(org => org.upperCategory === qaSelectedUpperCategory);
    }
    if (qaSelectedLowerCategory !== 'all') {
      filtered = filtered.filter(org => org.lowerCategory === qaSelectedLowerCategory);
    }
    const categories = Array.from(new Set(filtered.map(org => org.detailCategory).filter(Boolean)));
    return categories.sort();
  }, [qaSelectedUpperCategory, qaSelectedLowerCategory, organizations]);

  // Q&A 로그 완전한 필터링 로직
  const filteredConversationLogs = useMemo(() => {
    if (!conversationLogs) {
      console.log('No conversationLogs data');
      return [];
    }
    
    console.log('Total conversationLogs:', conversationLogs.length);
    console.log('Sample conversation log:', conversationLogs[0]);
    let filtered = [...conversationLogs];
    
    // 임시로 모든 대화 표시 (디버그용)
    console.log('All conversations loaded, no initial filtering');
    // filtered = filtered.filter(log => 
    //   log.messageCount && log.messageCount > 0
    // );
    
    // 검색어 필터링
    if (qaSearchQuery.trim()) {
      const query = qaSearchQuery.toLowerCase();
      filtered = filtered.filter(log => 
        (log.lastUserMessage && log.lastUserMessage.toLowerCase().includes(query)) ||
        (log.agentName && log.agentName.toLowerCase().includes(query)) ||
        (log.userName && log.userName.toLowerCase().includes(query))
      );
    }
    
    // 기간 필터링
    const now = new Date();
    switch (qaPeriodFilter) {
      case 'today':
        filtered = filtered.filter(log => {
          const logDate = new Date(log.lastMessageAt || log.updatedAt);
          return logDate.toDateString() === now.toDateString();
        });
        break;
      case 'week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        filtered = filtered.filter(log => {
          const logDate = new Date(log.lastMessageAt || log.updatedAt);
          return logDate >= weekAgo;
        });
        break;
      case 'month':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        filtered = filtered.filter(log => {
          const logDate = new Date(log.lastMessageAt || log.updatedAt);
          return logDate >= monthAgo;
        });
        break;
      case 'quarter':
        const quarterAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        filtered = filtered.filter(log => {
          const logDate = new Date(log.lastMessageAt || log.updatedAt);
          return logDate >= quarterAgo;
        });
        break;
    }
    
    // 사용자 유형 필터링
    if (qaUserTypeFilter !== 'all') {
      filtered = filtered.filter(log => {
        const position = log.userPosition?.toLowerCase() || '';
        switch (qaUserTypeFilter) {
          case 'student':
            return position.includes('학생') || position.includes('대학원생') || position.includes('학부생');
          case 'faculty':
            return position.includes('교수') || position.includes('직원') || position.includes('연구원');
          case 'admin':
            return position.includes('관리자') || position.includes('마스터');
          default:
            return true;
        }
      });
    }
    
    // 상위 조직 필터링
    if (qaSelectedUpperCategory !== 'all') {
      filtered = filtered.filter(log => log.userUpperCategory === qaSelectedUpperCategory);
    }
    
    // 하위 조직 필터링
    if (qaSelectedLowerCategory !== 'all') {
      filtered = filtered.filter(log => log.userLowerCategory === qaSelectedLowerCategory);
    }
    
    // 세부 조직 필터링
    if (qaSelectedDetailCategory !== 'all') {
      filtered = filtered.filter(log => log.userDetailCategory === qaSelectedDetailCategory);
    }
    
    // Q&A 로그 정렬 적용
    if (qaSortField) {
      filtered.sort((a: any, b: any) => {
        let aValue: any;
        let bValue: any;
        
        switch (qaSortField) {
          case 'responseMethod':
            // 응답 방식 그룹별 정렬: 문서만(우선) -> 문서 우선 + LLM -> LLM 우선
            const responseTypes = ['문서 우선 + LLM', 'LLM 우선', '문서만'];
            const aMethodIndex = (a.id || 1) % 3;
            const bMethodIndex = (b.id || 1) % 3;
            aValue = responseTypes[aMethodIndex];
            bValue = responseTypes[bMethodIndex];
            // 같은 그룹끼리 정렬하기 위해 우선순위 부여
            const methodPriority = { '문서만': 0, '문서 우선 + LLM': 1, 'LLM 우선': 2 };
            aValue = methodPriority[aValue as keyof typeof methodPriority];
            bValue = methodPriority[bValue as keyof typeof methodPriority];
            break;
          case 'responseStatus':
            // 응답 상태 그룹별 정렬: 성공(우선) -> 실패
            const aHasResponse = a.lastUserMessage && a.messageCount > 1;
            const bHasResponse = b.lastUserMessage && b.messageCount > 1;
            aValue = aHasResponse ? 0 : 1; // 성공=0 (우선), 실패=1
            bValue = bHasResponse ? 0 : 1;
            break;
          case 'responseTime':
            // 응답시간 수치별 정렬 (0.1초 ~ 2.5초)
            const aSeed = a.id || 1;
            const bSeed = b.id || 1;
            aValue = ((aSeed * 137) % 240 + 10) / 100; // 0.1 ~ 2.5초
            bValue = ((bSeed * 137) % 240 + 10) / 100;
            break;
          default:
            return 0;
        }
        
        // 문자열 정렬
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          if (qaSortDirection === 'asc') {
            return aValue.localeCompare(bValue);
          } else {
            return bValue.localeCompare(aValue);
          }
        }
        
        // 숫자 정렬
        if (typeof aValue === 'number' && typeof bValue === 'number') {
          return qaSortDirection === 'asc' ? aValue - bValue : bValue - aValue;
        }
        
        return 0;
      });
    }
    
    console.log('Filtered conversationLogs:', filtered.length);
    return filtered;
  }, [conversationLogs, qaSearchQuery, qaPeriodFilter, qaUserTypeFilter, qaSelectedUpperCategory, qaSelectedLowerCategory, qaSelectedDetailCategory, qaSortField, qaSortDirection]);

  // 필터된 조직 목록 (실시간 필터링) - API 데이터 사용
  const filteredOrganizationCategories = useMemo(() => {
    if (!organizations || organizations.length === 0) return [];
    
    let filtered = [...organizations];
    
    // 검색어 필터링
    if (userSearchQuery.trim()) {
      const query = userSearchQuery.toLowerCase();
      filtered = filtered.filter(category => 
        (category.upperCategory && category.upperCategory.toLowerCase().includes(query)) ||
        (category.lowerCategory && category.lowerCategory.toLowerCase().includes(query)) ||
        (category.detailCategory && category.detailCategory.toLowerCase().includes(query))
      );
    }
    
    // 상위 카테고리 필터링
    if (selectedUniversity !== 'all') {
      filtered = filtered.filter(category => 
        category.upperCategory === selectedUniversity
      );
    }
    
    // 하위 카테고리 필터링
    if (selectedCollege !== 'all') {
      filtered = filtered.filter(category => 
        category.lowerCategory === selectedCollege
      );
    }
    
    // 세부 카테고리 필터링
    if (selectedDepartment !== 'all') {
      filtered = filtered.filter(category => 
        category.detailCategory === selectedDepartment
      );
    }
    
    // 상태 필터링
    if (selectedOrgStatus !== 'all') {
      filtered = filtered.filter(category => 
        category.status === selectedOrgStatus
      );
    }
    
    // 정렬 적용
    filtered.sort((a: any, b: any) => {
      let aValue: any;
      let bValue: any;
      
      switch (organizationSortField) {
        case 'upperCategory':
          aValue = a.upperCategory || '';
          bValue = b.upperCategory || '';
          break;
        case 'lowerCategory':
          aValue = a.lowerCategory || '';
          bValue = b.lowerCategory || '';
          break;
        case 'detailCategory':
          aValue = a.detailCategory || '';
          bValue = b.detailCategory || '';
          break;
        case 'personnelCount':
          // 소속 인원 수 (랜덤하지만 일관된 값 생성)
          aValue = a.detailCategory ? Math.floor(Math.random() * 300) + 50 : Math.floor(Math.random() * 5000) + 1000;
          bValue = b.detailCategory ? Math.floor(Math.random() * 300) + 50 : Math.floor(Math.random() * 5000) + 1000;
          break;
        case 'agentCount':
          // 에이전트 수 (랜덤하지만 일관된 값 생성)
          aValue = Math.floor(Math.random() * 10) + 1;
          bValue = Math.floor(Math.random() * 10) + 1;
          break;
        case 'status':
          aValue = a.status || '';
          bValue = b.status || '';
          break;
        default:
          aValue = a.upperCategory || '';
          bValue = b.upperCategory || '';
      }
      
      // 문자열 비교
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        const comparison = aValue.localeCompare(bValue, 'ko');
        return organizationSortDirection === 'asc' ? comparison : -comparison;
      }
      
      // 숫자 비교
      if (typeof aValue === 'number' && typeof bValue === 'number') {
        return organizationSortDirection === 'asc' ? aValue - bValue : bValue - aValue;
      }
      
      return 0;
    });
    
    return filtered;
  }, [organizations, userSearchQuery, selectedUniversity, selectedCollege, selectedDepartment, selectedOrgStatus, organizationSortField, organizationSortDirection]);

  // Organization categories pagination state
  const [orgCategoriesCurrentPage, setOrgCategoriesCurrentPage] = useState(1);

  // Organization categories pagination calculations (통일된 15개 항목 페이지네이션)
  const totalOrgCategoriesPages = Math.ceil((filteredOrganizationCategories?.length || 0) / ITEMS_PER_PAGE);
  const organizationCategoriesStartIndex = (orgCategoriesCurrentPage - 1) * ITEMS_PER_PAGE;
  const organizationCategoriesEndIndex = organizationCategoriesStartIndex + ITEMS_PER_PAGE;
  const paginatedOrganizationCategories = filteredOrganizationCategories?.slice(organizationCategoriesStartIndex, organizationCategoriesEndIndex) || [];

  // 검색 실행 함수
  const executeSearch = () => {
    setHasSearched(true);
    setUserCurrentPage(1); // 검색 시 첫 페이지로 이동
    setOrgCategoriesCurrentPage(1); // 조직 페이지도 리셋
  };

  // 필터 초기화 함수
  const resetFilters = () => {
    setSelectedUniversity('all');
    setSelectedCollege('all');
    setSelectedDepartment('all');
    setSelectedOrgStatus('all'); // 상태 필터 초기화
    setSelectedDocumentType('all'); // 상태 필터 초기화
    setSelectedDocumentPeriod('all'); // 시스템 역할 필터 초기화
    setSelectedAgentType('all'); // 유형 필터 초기화
    setUserSearchQuery('');
    setHasSearched(false);
    setUserCurrentPage(1); // 필터 초기화 시 첫 페이지로 이동
    setOrgCategoriesCurrentPage(1); // 조직 페이지도 리셋
  };

  // 문서 필터 초기화 함수
  const resetDocumentFilters = () => {
    setSelectedDocumentCategory('all');
    setSelectedDocumentType('all');
    setSelectedDocumentPeriod('all');
    setDocumentSearchQuery('');
    setHasDocumentSearched(false);
  };

  // 문서 상세 보기 열기
  const openDocumentDetail = (document: any) => {
    setSelectedDocument(document);
    setIsDocumentDetailDialogOpen(true);
  };

  // 드롭박스 변경 시 자동 검색 실행
  const handleDocumentFilterChange = () => {
    setHasDocumentSearched(true);
  };



  // 사용자 편집 폼 초기화
  const userEditForm = useForm<UserEditFormData>({
    resolver: zodResolver(userEditSchema),
    defaultValues: {
      name: "",
      email: "",
      upperCategory: "none",
      lowerCategory: "",
      detailCategory: "",
      position: "",
      role: "user",
      status: "active",
    },
  });

  // 새 사용자 생성 폼 초기화
  const newUserForm = useForm<NewUserFormData>({
    resolver: zodResolver(newUserSchema),
    defaultValues: {
      name: "",
      email: "",
      userId: "",
      userType: "student",
      upperCategory: "",
      lowerCategory: "",
      detailCategory: "",
      position: "",
      role: "user",
      status: "active",
    },
  });

  // 조직 편집 폼 초기화
  const orgCategoryEditForm = useForm<OrgCategoryEditFormData>({
    resolver: zodResolver(orgCategoryEditSchema),
    defaultValues: {
      name: "",
      upperCategory: "",
      lowerCategory: "",
      detailCategory: "",
      description: "",
      status: "활성",
    },
  });

  // 사용자 상세 정보 편집 열기
  const openUserDetailDialog = (user: User) => {
    console.log('Opening user detail dialog for user:', user);
    setSelectedUser(user);
    userEditForm.reset({
      name: (user as any).name || `${user.firstName || ''} ${user.lastName || ''}`.trim(),
      email: user.email || "",
      userType: (user as any).userType || "student",
      upperCategory: (user as any).upperCategory || "none",
      lowerCategory: (user as any).lowerCategory || "",
      detailCategory: (user as any).detailCategory || "",
      position: (user as any).position || "",
      role: (user.role as any) || "user",
      status: (user as any).status || "active",
    });
    
    // 사용자 편집 소속 정보 초기화
    setUserEditAffiliations([{
      upperCategory: (user as any).upperCategory || "",
      lowerCategory: (user as any).lowerCategory || "",
      detailCategory: (user as any).detailCategory || "",
      position: (user as any).position || "",
      organizationName: (user as any).organizationName || ""
    }]);
    
    console.log('Selected user set to:', user);
    setIsUserDetailDialogOpen(true);
  };

  // 사용자 편집 뮤테이션
  const updateUserMutation = useMutation({
    mutationFn: async (data: UserEditFormData & { id: string }) => {
      const payload = {
        name: data.name,
        email: data.email || null,
        userType: data.userType,
        upperCategory: data.upperCategory === "none" ? null : data.upperCategory,
        lowerCategory: data.lowerCategory || null,
        detailCategory: data.detailCategory || null,
        position: data.position || null,
        organizationName: userEditAffiliations[0]?.organizationName || null,
        role: data.role,
        status: data.status,
      };
      const response = await apiRequest("PATCH", `/api/admin/users/${data.id}`, payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({
        title: "성공",
        description: "사용자 정보가 수정되었습니다.",
      });
      setIsUserDetailDialogOpen(false);
      setSelectedUser(null);
    },
    onError: (error: Error) => {
      toast({
        title: "오류",
        description: "사용자 정보 수정에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  

  // 새 사용자 생성 뮤테이션
  const createUserMutation = useMutation({
    mutationFn: async (data: NewUserFormData) => {
      const payload = {
        id: data.userId,
        username: data.userId,
        name: data.name,
        email: data.email,
        userType: data.userType,
        role: data.role || "user",
        status: data.status,
        upperCategory: newUserAffiliations[0]?.upperCategory || null,
        lowerCategory: newUserAffiliations[0]?.lowerCategory || null,
        detailCategory: newUserAffiliations[0]?.detailCategory || null,
        position: newUserAffiliations[0]?.position || null,
        organizationName: newUserAffiliations[0]?.organizationName || null,
        password: "defaultPassword123!", // 기본 비밀번호
      };
      const response = await apiRequest("POST", "/api/admin/users", payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({
        title: "성공",
        description: "새 사용자가 생성되었습니다.",
      });
      setIsNewUserDialogOpen(false);
      newUserForm.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "오류",
        description: "사용자 생성에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  // 조직 편집 열기
  const openOrgCategoryEditDialog = (category: any) => {
    setEditingOrgCategory(category);
    orgCategoryEditForm.reset({
      name: category.name || category.detailCategory || "",
      upperCategory: category.upperCategory || "",
      lowerCategory: category.lowerCategory || "",
      detailCategory: category.detailCategory || "",
      description: category.description || "",
      status: category.status || "활성",
    });
    setIsOrgCategoryEditDialogOpen(true);
  };

  // 조직 편집 뮤테이션
  const updateOrgCategoryMutation = useMutation({
    mutationFn: async (data: OrgCategoryEditFormData & { id: number }) => {
      const updatePayload = {
        name: data.name,
        upperCategory: data.upperCategory || null,
        lowerCategory: data.lowerCategory || null,
        detailCategory: data.detailCategory || null,
        description: data.description || null,
        status: data.status,
      };
      const response = await apiRequest("PATCH", `/api/admin/organizations/${data.id}`, updatePayload);
      return response.json();
    },
    onSuccess: (updatedCategory) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/organizations'] });
      
      // 현재 편집 중인 카테고리 정보도 업데이트
      if (editingOrgCategory && updatedCategory) {
        setEditingOrgCategory(updatedCategory);
      }
      
      toast({
        title: "성공",
        description: "조직 정보가 수정되었습니다.",
      });
      setIsOrgCategoryEditDialogOpen(false);
      setEditingOrgCategory(null);
    },
    onError: (error: Error) => {
      toast({
        title: "오류",
        description: "조직 정보 수정에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  // 사용자 카테고리 데이터 (실제 사용자 데이터 기반)
  const upperCategories = useMemo(() => {
    if (!users || users.length === 0) return [];
    const categories = Array.from(new Set(users.map(user => (user as any).upperCategory).filter(Boolean)));
    return categories.sort();
  }, [users]);

  const lowerCategories = useMemo(() => {
    if (!users || users.length === 0 || selectedUniversity === 'all') return [];
    const categories = Array.from(new Set(
      users
        .filter(user => (user as any).upperCategory === selectedUniversity)
        .map(user => (user as any).lowerCategory)
        .filter(Boolean)
    ));
    return categories.sort();
  }, [users, selectedUniversity]);

  const detailCategories = useMemo(() => {
    if (!users || users.length === 0 || selectedCollege === 'all' || selectedUniversity === 'all') return [];
    const categories = Array.from(new Set(
      users
        .filter(user => 
          (user as any).upperCategory === selectedUniversity && 
          (user as any).lowerCategory === selectedCollege
        )
        .map(user => (user as any).detailCategory)
        .filter(Boolean)
    ));
    return categories.sort();
  }, [users, selectedUniversity, selectedCollege]);



  // 상위 카테고리 변경 시 하위 카테고리 초기화 (실시간 적용)
  const handleUpperCategoryChange = (value: string) => {
    setSelectedUniversity(value);
    setSelectedCollege('all');
    setSelectedDepartment('all');
    setHasSearched(true); // 실시간 적용
    setUserCurrentPage(1); // 사용자 페이지 리셋
  };

  // 하위 카테고리 변경 시 세부 카테고리 초기화 (실시간 적용)
  const handleLowerCategoryChange = (value: string) => {
    setSelectedCollege(value);
    setSelectedDepartment('all');
    setHasSearched(true); // 실시간 적용
    setUserCurrentPage(1); // 사용자 페이지 리셋
  };

  // 세부 카테고리 변경 시 실시간 적용
  const handleDetailCategoryChange = (value: string) => {
    setSelectedDepartment(value);
    setHasSearched(true); // 실시간 적용
    setUserCurrentPage(1); // 사용자 페이지 리셋
  };

  // Q&A 로그 조직 핸들러 함수들
  const handleQAUpperCategoryChange = (value: string) => {
    setQASelectedUpperCategory(value);
    setQASelectedLowerCategory('all');
    setQASelectedDetailCategory('all');
  };

  const handleQALowerCategoryChange = (value: string) => {
    setQASelectedLowerCategory(value);
    setQASelectedDetailCategory('all');
  };

  const handleQADetailCategoryChange = (value: string) => {
    setQASelectedDetailCategory(value);
  };

  // Q&A 로그 필터 초기화 함수
  const resetQAFilters = () => {
    setQASelectedUpperCategory('all');
    setQASelectedLowerCategory('all');
    setQASelectedDetailCategory('all');
    setQaUserTypeFilter('all');
    setQaPeriodFilter('today');
    setQaSearchQuery('');
    setQaLogCurrentPage(1); // 페이지 리셋
  };

  // 질의응답 상세보기 모달 열기 함수
  const openQADetailModal = (log: any) => {
    console.log('QA Detail Modal opened with log:', log);
    setSelectedQALog(log);
    setShowQADetailModal(true);
  };



  // 에이전트 전용 상태 (사용자 검색과 분리)
  const [agentSearchQuery, setAgentSearchQuery] = useState('');
  const [agentFilterUpperCategory, setAgentFilterUpperCategory] = useState('all');
  const [agentFilterLowerCategory, setAgentFilterLowerCategory] = useState('all');
  const [agentFilterDetailCategory, setAgentFilterDetailCategory] = useState('all');
  const [agentFilterType, setAgentFilterType] = useState('all');
  const [agentFilterStatus, setAgentFilterStatus] = useState('all');
  const [hasAgentSearched, setHasAgentSearched] = useState(true);





  // 에이전트 필터 초기화 함수
  const resetAgentFilters = () => {
    setAgentSearchQuery('');
    setAgentFilterUpperCategory('all');
    setAgentFilterLowerCategory('all');
    setAgentFilterDetailCategory('all');
    setAgentFilterType('all');
    setAgentFilterStatus('all');
    setHasAgentSearched(false);
    setAgentCurrentPage(1); // 필터 초기화 시 페이지 리셋
  };

  // 에이전트 필터링 로직
  const filteredAgents = useMemo(() => {
    if (!agents) return [];
    
    // 검색을 하지 않은 경우 모든 에이전트 표시 (초기 화면)
    if (!hasAgentSearched) return [...agents];
    
    let filtered = [...agents];
    
    // 검색어 필터링
    if (agentSearchQuery.trim()) {
      const query = agentSearchQuery.toLowerCase();
      filtered = filtered.filter(agent => 
        agent.name.toLowerCase().includes(query) ||
        agent.description.toLowerCase().includes(query)
      );
    }
    
    // 상위 카테고리 필터링
    if (agentFilterUpperCategory !== 'all') {
      filtered = filtered.filter(agent => 
        (agent as any).upperCategory === agentFilterUpperCategory
      );
    }
    
    // 하위 카테고리 필터링
    if (agentFilterLowerCategory !== 'all') {
      filtered = filtered.filter(agent => 
        (agent as any).lowerCategory === agentFilterLowerCategory
      );
    }
    
    // 세부 카테고리 필터링
    if (agentFilterDetailCategory !== 'all') {
      filtered = filtered.filter(agent => 
        (agent as any).detailCategory === agentFilterDetailCategory
      );
    }
    
    // 에이전트 유형 필터링
    if (agentFilterType !== 'all') {
      filtered = filtered.filter(agent => 
        agent.category === agentFilterType
      );
    }
    
    // 상태 필터링
    if (agentFilterStatus !== 'all') {
      filtered = filtered.filter(agent => {
        if (agentFilterStatus === 'active') return agent.isActive;
        if (agentFilterStatus === 'inactive') return !agent.isActive;
        return true;
      });
    }
    
    return filtered;
  }, [agents, agentSearchQuery, agentFilterUpperCategory, agentFilterLowerCategory, agentFilterDetailCategory, agentFilterType, agentFilterStatus, hasAgentSearched]);



  // 에이전트 정렬 핸들러
  const handleAgentSort = (field: string) => {
    if (agentSortField === field) {
      setAgentSortDirection(agentSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setAgentSortField(field);
      setAgentSortDirection('asc');
    }
  };

  const handleDocumentSort = (field: string) => {
    if (documentSortField === field) {
      setDocumentSortDirection(documentSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setDocumentSortField(field);
      setDocumentSortDirection('asc');
    }
  };

  const handleOrganizationSort = (field: string) => {
    if (organizationSortField === field) {
      setOrganizationSortDirection(organizationSortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setOrganizationSortField(field);
      setOrganizationSortDirection('asc');
    }
  };

  // 샘플 문서 데이터
  const sampleDocuments = [
    { name: "2024학년도 수강신청 안내.pdf", type: "강의 자료", size: "2.1 MB", date: "2024-01-15", agents: ["학사 안내봇"], status: "활성", uploader: "admin001" },
    { name: "신입생 오리엔테이션 가이드.docx", type: "정책 문서", size: "1.8 MB", date: "2024-02-28", agents: ["입학처 안내봇"], status: "활성", uploader: "prof001" },
    { name: "졸업논문 작성 가이드라인.pdf", type: "매뉴얼", size: "3.2 MB", date: "2024-03-10", agents: ["학사 안내봇", "교수 상담봇"], status: "활성", uploader: "prof002" },
    { name: "장학금 신청서 양식.xlsx", type: "양식", size: "156 KB", date: "2024-01-20", agents: ["학생 지원봇"], status: "활성", uploader: "admin002" },
    { name: "2024년 1학기 시간표.pdf", type: "공지사항", size: "892 KB", date: "2024-02-05", agents: ["학사 안내봇"], status: "활성", uploader: "admin001" },
    { name: "컴퓨터공학과 교육과정표.pdf", type: "교육과정", size: "1.4 MB", date: "2024-01-30", agents: ["학과 안내봇"], status: "활성", uploader: "prof003" },
    { name: "도서관 이용 안내서.docx", type: "매뉴얼", size: "2.3 MB", date: "2024-02-12", agents: ["도서관 봇"], status: "활성", uploader: "lib001" },
    { name: "기숙사 입사 신청서.pdf", type: "양식", size: "678 KB", date: "2024-01-25", agents: ["생활관 안내봇"], status: "활성", uploader: "dorm001" },
    { name: "취업 준비 가이드북.pdf", type: "강의 자료", size: "4.1 MB", date: "2024-03-05", agents: ["취업 상담봇"], status: "활성", uploader: "career001" },
    { name: "학생회 활동 규정.docx", type: "정책 문서", size: "1.2 MB", date: "2024-02-18", agents: ["학생회 봇"], status: "활성", uploader: "student001" },
    { name: "실험실 안전수칙.pdf", type: "매뉴얼", size: "2.8 MB", date: "2024-01-12", agents: ["안전관리 봇"], status: "활성", uploader: "safety001" },
    { name: "교환학생 프로그램 안내.pdf", type: "공지사항", size: "1.9 MB", date: "2024-02-22", agents: ["국제교류 봇"], status: "활성", uploader: "intl001" },
    { name: "체육관 시설 이용 안내.docx", type: "매뉴얼", size: "1.1 MB", date: "2024-01-08", agents: ["체육시설 봇"], status: "활성", uploader: "sports001" },
    { name: "등록금 납부 안내서.pdf", type: "양식", size: "945 KB", date: "2024-01-18", agents: ["재무 안내봇"], status: "활성", uploader: "finance001" },
    { name: "졸업사정 기준표.xlsx", type: "정책 문서", size: "234 KB", date: "2024-02-15", agents: ["학사 안내봇"], status: "활성", uploader: "admin001" },
    { name: "연구실 배정 신청서.pdf", type: "양식", size: "567 KB", date: "2024-03-01", agents: ["대학원 안내봇"], status: "활성", uploader: "grad001" },
    { name: "학과별 커리큘럼 가이드.pdf", type: "교육과정", size: "3.7 MB", date: "2024-01-22", agents: ["학과 안내봇"], status: "활성", uploader: "prof001" },
    { name: "휴학 신청 절차.docx", type: "매뉴얼", size: "834 KB", date: "2024-02-08", agents: ["학사 안내봇"], status: "활성", uploader: "admin002" },
    { name: "교내 동아리 활동 가이드.pdf", type: "공지사항", size: "1.6 MB", date: "2024-01-28", agents: ["동아리 안내봇"], status: "활성", uploader: "club001" },
    { name: "성적 이의신청서.pdf", type: "양식", size: "412 KB", date: "2024-02-25", agents: ["학사 안내봇"], status: "활성", uploader: "admin001" },
    { name: "캡스톤 프로젝트 가이드라인.pdf", type: "강의 자료", size: "2.9 MB", date: "2024-03-08", agents: ["교수 상담봇"], status: "활성", uploader: "prof004" },
    { name: "학생 상담 프로그램 안내.docx", type: "공지사항", size: "1.3 MB", date: "2024-02-10", agents: ["상담 안내봇"], status: "활성", uploader: "counsel001" },
    { name: "교육실습 신청서.xlsx", type: "양식", size: "189 KB", date: "2024-01-16", agents: ["교육대학 봇"], status: "비활성", uploader: "edu001" },
    { name: "논문 심사 기준표.pdf", type: "정책 문서", size: "1.7 MB", date: "2024-02-28", agents: ["대학원 안내봇"], status: "활성", uploader: "grad002" },
    { name: "학교 시설물 이용 규칙.pdf", type: "매뉴얼", size: "2.4 MB", date: "2024-01-05", agents: ["시설관리 봇"], status: "활성", uploader: "facility001" },
    { name: "인턴십 프로그램 안내서.pdf", type: "공지사항", size: "2.1 MB", date: "2024-03-12", agents: ["취업 상담봇"], status: "활성", uploader: "career002" },
    { name: "학점 교류 신청서.docx", type: "양식", size: "623 KB", date: "2024-02-05", agents: ["학사 안내봇"], status: "활성", uploader: "admin003" },
    { name: "연구윤리 가이드라인.pdf", type: "정책 문서", size: "1.8 MB", date: "2024-01-31", agents: ["연구지원 봇"], status: "활성", uploader: "research001" },
    { name: "학생증 재발급 신청서.pdf", type: "양식", size: "345 KB", date: "2024-02-20", agents: ["학생 지원봇"], status: "활성", uploader: "admin001" },
    { name: "교수법 워크샵 자료.pptx", type: "강의 자료", size: "5.2 MB", date: "2024-03-15", agents: ["교수 개발봇"], status: "활성", uploader: "prof005" }
  ];

  // 문서 정렬 함수
  const sortedDocuments = useMemo(() => {
    // 파일 크기를 바이트로 변환하는 함수 (로컬 함수로 정의)
    const parseSize = (sizeStr: string): number => {
      const units = { 'KB': 1024, 'MB': 1024 * 1024, 'GB': 1024 * 1024 * 1024 };
      const match = sizeStr.match(/^([\d.]+)\s*(KB|MB|GB)$/);
      if (match) {
        const value = parseFloat(match[1]);
        const unit = match[2] as keyof typeof units;
        return value * units[unit];
      }
      return 0;
    };

    return [...sampleDocuments].sort((a, b) => {
      let aValue: any, bValue: any;
      
      switch (documentSortField) {
        case 'name':
          aValue = a.name;
          bValue = b.name;
          break;
        case 'type':
          aValue = a.type;
          bValue = b.type;
          break;
        case 'size':
          // 크기를 바이트 단위로 변환하여 정렬
          aValue = parseSize(a.size);
          bValue = parseSize(b.size);
          break;
        case 'date':
          aValue = new Date(a.date);
          bValue = new Date(b.date);
          break;
        case 'agents':
          aValue = a.agents[0] || '';
          bValue = b.agents[0] || '';
          break;
        case 'status':
          aValue = a.status;
          bValue = b.status;
          break;
        default:
          return 0;
      }

      if (documentSortField === 'size' || documentSortField === 'date') {
        // 숫자나 날짜는 직접 비교
        if (documentSortDirection === 'asc') {
          return aValue > bValue ? 1 : -1;
        } else {
          return aValue < bValue ? 1 : -1;
        }
      } else {
        // 문자열은 localeCompare 사용
        const aStr = String(aValue);
        const bStr = String(bValue);
        if (documentSortDirection === 'asc') {
          return aStr.localeCompare(bStr);
        } else {
          return bStr.localeCompare(aStr);
        }
      }
    });
  }, [sampleDocuments, documentSortField, documentSortDirection]);





  // 정렬된 에이전트 목록
  const sortedAgents = useMemo(() => {
    // 검색을 하지 않은 경우 모든 에이전트 표시, 검색한 경우 필터링된 에이전트 표시
    const agentsToSort = hasAgentSearched ? filteredAgents : agents || [];
    
    return [...agentsToSort].sort((a, b) => {
      let aValue: any;
      let bValue: any;
      
      // 특별한 필드들에 대한 처리
      if (agentSortField === 'manager') {
        aValue = (a as any).managerFirstName && (a as any).managerLastName 
          ? `${(a as any).managerFirstName} ${(a as any).managerLastName}` 
          : '';
        bValue = (b as any).managerFirstName && (b as any).managerLastName 
          ? `${(b as any).managerFirstName} ${(b as any).managerLastName}` 
          : '';
      } else if (agentSortField === 'organization') {
        aValue = (a as any).organizationName || '';
        bValue = (b as any).organizationName || '';
      } else if (agentSortField === 'documentCount') {
        aValue = (a as any).documentCount || 0;
        bValue = (b as any).documentCount || 0;
      } else if (agentSortField === 'userCount') {
        aValue = (a as any).userCount || 0;
        bValue = (b as any).userCount || 0;
      } else if (agentSortField === 'createdAt') {
        aValue = (a as any).lastUsedAt || a.createdAt || '';
        bValue = (b as any).lastUsedAt || b.createdAt || '';
      } else {
        aValue = a[agentSortField as keyof Agent];
        bValue = b[agentSortField as keyof Agent];
      }
      
      // 문자열인 경우 대소문자 구분 없이 정렬
      if (typeof aValue === 'string') aValue = aValue.toLowerCase();
      if (typeof bValue === 'string') bValue = bValue.toLowerCase();
      
      if (aValue < bValue) return agentSortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return agentSortDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [agents, filteredAgents, agentSortField, agentSortDirection, hasAgentSearched]);

  const agentTotalPages = Math.ceil((sortedAgents?.length || 0) / AGENTS_PER_PAGE);

  // 사용자 목록 페이지네이션
  const userPagination = usePagination({
    data: sortedUsers,
    itemsPerPage: ITEMS_PER_PAGE,
  });



  // 조직 목록 페이지네이션
  const organizationPagination = usePagination({
    data: filteredOrganizationCategories,
    itemsPerPage: ITEMS_PER_PAGE,
  });

  // 문서 목록 페이지네이션
  const documentPagination = usePagination({
    data: documentList || [],
    itemsPerPage: ITEMS_PER_PAGE,
  });









  // 에이전트 Excel 내보내기 뮤테이션
  const exportAgentsMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/admin/agents/export', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });
      
      if (!response.ok) {
        throw new Error('Export failed');
      }
      
      const blob = await response.blob();
      return blob;
    },
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `Agent_List_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "성공",
        description: t('admin.agentDownloadSuccess'),
      });
    },
    onError: (error: Error) => {
      toast({
        title: "오류",
        description: t('admin.agentDownloadFailed'),
        variant: "destructive",
      });
    },
  });

  // 에이전트 Excel 내보내기 함수
  const exportAgentsToExcel = () => {
    exportAgentsMutation.mutate();
  };



  // 문서-에이전트 연결 관련 핸들러
  const handleAgentSelection = (agentId: number, isSelected: boolean) => {
    setConnectedAgentsList(prev => {
      if (isSelected) {
        return [...prev, agentId];
      } else {
        return prev.filter(id => id !== agentId);
      }
    });
  };

  const handleSaveDocumentConnections = () => {
    if (documentDetailData) {
      updateDocumentAgentConnectionsMutation.mutate({
        documentId: documentDetailData.id,
        connectedAgents: connectedAgentsList
      });
    }
  };





  // 문서 파일 선택 핸들러
  const handleDocumentFileSelect = () => {
    console.log("파일 선택 버튼 클릭됨");
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // 에이전트 파일 선택 핸들러
  const handleAgentFileSelect = () => {
    console.log("에이전트 파일 선택 버튼 클릭됨");
    if (agentFileInputRef.current) {
      agentFileInputRef.current.click();
    }
  };

  // 에이전트 파일 선택 변경 핸들러
  const handleAgentFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (files.length > 0) {
      const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      ];
      
      const validFiles = files.filter(file => 
        allowedTypes.includes(file.type) && file.size <= 50 * 1024 * 1024
      );
      
      if (validFiles.length !== files.length) {
        toast({
          title: "파일 형식 오류",
          description: "지원하지 않는 파일 형식이 있거나 크기가 50MB를 초과합니다.",
          variant: "destructive",
        });
      }
      
      if (validFiles.length > 0) {
        setSelectedFiles((prev: File[]) => [...prev, ...validFiles]);
        toast({
          title: "파일 선택됨",
          description: `${validFiles.length}개 파일이 선택되었습니다.`,
        });
      }
    }
  };

  // 파일 선택 변경 핸들러 (다중 파일 지원)
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (files.length > 0) {
      const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      ];
      
      const validFiles: File[] = [];
      const invalidFiles: string[] = [];
      
      for (const file of files) {
        // 파일 크기 체크 (50MB)
        if (file.size > 50 * 1024 * 1024) {
          invalidFiles.push(`${file.name} (크기 초과)`);
          continue;
        }
        
        // 파일 타입 체크
        if (!allowedTypes.includes(file.type)) {
          invalidFiles.push(`${file.name} (지원하지 않는 형식)`);
          continue;
        }
        
        validFiles.push(file);
      }
      
      if (invalidFiles.length > 0) {
        toast({
          title: "일부 파일이 제외됨",
          description: `${invalidFiles.join(', ')}`,
          variant: "destructive",
        });
      }
      
      if (validFiles.length > 0) {
        setSelectedDocumentFiles(prev => {
          const totalFiles = prev.length + validFiles.length;
          if (totalFiles > 8) {
            const allowedCount = 8 - prev.length;
            const allowedFiles = validFiles.slice(0, allowedCount);
            
            if (allowedCount > 0) {
              toast({
                title: "파일 개수 제한",
                description: `최대 8개까지만 선택 가능합니다. ${allowedCount}개 파일만 추가되었습니다.`,
                variant: "destructive",
              });
              return [...prev, ...allowedFiles];
            } else {
              toast({
                title: "파일 개수 제한",
                description: "최대 8개까지만 선택할 수 있습니다.",
                variant: "destructive",
              });
              return prev;
            }
          }
          
          return [...prev, ...validFiles];
        });
        
        if (validFiles.length <= 8) {
          toast({
            title: "파일 선택됨",
            description: `${validFiles.length}개 파일이 선택되었습니다.`,
          });
        }
      }
    }
    
    // 파일 입력 값 리셋 (같은 파일을 다시 선택할 수 있도록)
    e.target.value = '';
  };

  // 선택된 파일 제거 핸들러
  const handleRemoveFile = (index: number) => {
    setSelectedDocumentFiles(prev => prev.filter((_, i) => i !== index));
  };

  // 모든 파일 제거 핸들러
  const handleClearAllFiles = () => {
    setSelectedDocumentFiles([]);
  };

  // 드래그 오버 핸들러
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // 드래그 엔터 핸들러
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // 드래그 리브 핸들러
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  // 드롭 핸들러
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      const allowedTypes = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      ];
      
      const validFiles: File[] = [];
      const invalidFiles: string[] = [];
      
      for (const file of files) {
        // 파일 크기 체크 (50MB)
        if (file.size > 50 * 1024 * 1024) {
          invalidFiles.push(`${file.name} (크기 초과)`);
          continue;
        }
        
        // 파일 타입 체크
        if (!allowedTypes.includes(file.type)) {
          invalidFiles.push(`${file.name} (지원하지 않는 형식)`);
          continue;
        }
        
        validFiles.push(file);
      }
      
      if (invalidFiles.length > 0) {
        toast({
          title: "일부 파일이 제외됨",
          description: `${invalidFiles.join(', ')}`,
          variant: "destructive",
        });
      }
      
      if (validFiles.length > 0) {
        setSelectedDocumentFiles(prev => [...prev, ...validFiles]);
        toast({
          title: "파일 추가됨",
          description: `${validFiles.length}개 파일이 추가되었습니다.`,
        });
      }
    }
  };

  // 사용자 파일 선택 핸들러
  const handleUserFileSelect = () => {
    if (userFileInputRef.current) {
      userFileInputRef.current.click();
    }
  };

  // Organization category file handlers
  const handleOrgCategoryFileSelect = () => {
    if (orgCategoryFileInputRef.current) {
      orgCategoryFileInputRef.current.click();
    }
  };

  const handleOrgCategoryFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (files.length > 0) {
      const allowedTypes = [
        'application/vnd.ms-excel', // .xls
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
        'text/csv', // .csv
        'application/csv' // .csv alternative
      ];
      
      const validFiles: File[] = [];
      const invalidFiles: string[] = [];
      
      for (const file of files) {
        if (file.size > 50 * 1024 * 1024) {
          invalidFiles.push(`${file.name} (파일 크기가 50MB를 초과함)`);
          continue;
        }
        
        // Check both MIME type and file extension for better compatibility
        const fileName = file.name.toLowerCase();
        const isValidMimeType = allowedTypes.includes(file.type);
        const isValidExtension = fileName.endsWith('.xlsx') || fileName.endsWith('.xls') || fileName.endsWith('.csv');
        
        if (!isValidMimeType && !isValidExtension) {
          invalidFiles.push(`${file.name} (지원하지 않는 형식: CSV, Excel 파일만 지원)`);
          continue;
        }
        
        validFiles.push(file);
      }
      
      if (invalidFiles.length > 0) {
        toast({
          title: "일부 파일이 제외됨",
          description: `${invalidFiles.join(', ')}`,
          variant: "destructive",
        });
      }
      
      if (validFiles.length > 0) {
        setSelectedOrgCategoryFiles(prev => [...prev, ...validFiles]);
        toast({
          title: "파일 추가됨",
          description: `${validFiles.length}개 파일이 추가되었습니다.`,
        });
      }
    }
    
    // Clear the input value so the same file can be selected again
    if (e.target) {
      e.target.value = '';
    }
  };

  const handleOrgCategoryUpload = async () => {
    if (selectedOrgCategoryFiles.length === 0) {
      toast({
        title: "파일을 선택해주세요",
        variant: "destructive",
      });
      return;
    }

    setIsOrgCategoryUploading(true);
    setOrgCategoryUploadProgress(0);

    try {
      const formData = new FormData();
      
      // Add all files to the same FormData
      for (const file of selectedOrgCategoryFiles) {
        formData.append('files', file);
      }
      
      // Add options
      formData.append('overwriteExisting', orgOverwriteExisting.toString());


      const response = await fetch('/api/admin/upload-org-categories', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || '조직 파일 업로드에 실패했습니다');
      }

      const result = await response.json();
      setOrgCategoryUploadProgress(100);
      
      toast({
        title: "업로드 완료",
        description: result.message || `${result.totalProcessed || selectedOrgCategoryFiles.length}개 조직이 처리되었습니다.`,
      });

      // Refresh organization categories data and uploaded files list
      await queryClient.invalidateQueries({ queryKey: ['/api/admin/organizations'] });
      await queryClient.invalidateQueries({ queryKey: ['/api/admin/organization-files'] });
      await refetchOrganizations();
      await refetchOrgFiles();

      setIsOrgCategoryUploadDialogOpen(false);
      setSelectedOrgCategoryFiles([]);
      setOrgCategoryUploadProgress(0);
      
      // Reset filters to show all data
      setSelectedUniversity('all');
      setSelectedCollege('all');
      setSelectedDepartment('all');
      setUserSearchQuery('');
      
    } catch (error: any) {
      console.error('Organization category upload error:', error);
      toast({
        title: "업로드 실패",
        description: error.message || "조직 파일 업로드 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsOrgCategoryUploading(false);
    }
  };

  // 사용자 파일 입력 변경 핸들러
  const handleUserFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (files.length > 0) {
      const validFiles: File[] = [];
      const invalidFiles: string[] = [];
      
      for (const file of files) {
        // 파일 크기 체크 (50MB로 증가)
        if (file.size > 50 * 1024 * 1024) {
          invalidFiles.push(`${file.name} (크기 초과 - 최대 50MB)`);
          continue;
        }
        
        // 파일 확장자로 검증 (가장 신뢰할 수 있는 방법)
        const fileName = file.name.toLowerCase();
        const isValidFile = fileName.endsWith('.csv') || 
                           fileName.endsWith('.xlsx') || 
                           fileName.endsWith('.xls');
        
        if (!isValidFile) {
          invalidFiles.push(`${file.name} (지원하지 않는 형식 - .csv, .xlsx, .xls만 가능)`);
          continue;
        }
        
        validFiles.push(file);
      }
      
      if (invalidFiles.length > 0) {
        toast({
          title: "일부 파일이 제외됨",
          description: invalidFiles.join(', '),
          variant: "destructive",
        });
      }
      
      if (validFiles.length > 0) {
        setSelectedUserFiles(validFiles);
        toast({
          title: "파일 선택됨",
          description: `${validFiles.length}개 파일이 선택되었습니다.`,
        });
      }
    }
    
    e.target.value = '';
  };

  // 사용자 파일 드롭 핸들러
  const handleUserFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      const validFiles: File[] = [];
      const invalidFiles: string[] = [];
      
      for (const file of files) {
        // 파일 크기 체크 (50MB로 증가)
        if (file.size > 50 * 1024 * 1024) {
          invalidFiles.push(`${file.name} (크기 초과 - 최대 50MB)`);
          continue;
        }
        
        // 파일 확장자로 검증 (가장 신뢰할 수 있는 방법)
        const fileName = file.name.toLowerCase();
        const isValidFile = fileName.endsWith('.csv') || 
                           fileName.endsWith('.xlsx') || 
                           fileName.endsWith('.xls');
        
        if (!isValidFile) {
          invalidFiles.push(`${file.name} (지원하지 않는 형식 - .csv, .xlsx, .xls만 가능)`);
          continue;
        }
        
        validFiles.push(file);
      }
      
      if (invalidFiles.length > 0) {
        toast({
          title: "일부 파일이 제외됨",
          description: invalidFiles.join(', '),
          variant: "destructive",
        });
      }
      
      if (validFiles.length > 0) {
        setSelectedUserFiles(validFiles);
        toast({
          title: "파일 추가됨",
          description: `${validFiles.length}개 파일이 추가되었습니다.`,
        });
      }
    }
  };

  // 사용자 엑셀 내보내기 핸들러
  const handleExcelExport = async () => {
    try {
      const response = await fetch('/api/admin/users/export', {
        method: 'GET',
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('엑셀 내보내기에 실패했습니다');
      }

      // 파일 다운로드
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `사용자목록_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast({
        title: "내보내기 완료",
        description: "사용자 목록이 엑셀 파일로 다운로드되었습니다.",
      });
    } catch (error) {
      console.error('Excel export error:', error);
      toast({
        title: "내보내기 실패",
        description: "엑셀 파일 생성 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // 조직 엑셀 내보내기 핸들러
  const handleOrganizationExcelExport = async () => {
    try {
      const response = await fetch('/api/admin/organizations/export', {
        method: 'GET',
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('엑셀 내보내기에 실패했습니다');
      }

      // 파일 다운로드
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `조직목록_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast({
        title: "내보내기 완료",
        description: "조직 목록이 엑셀 파일로 다운로드되었습니다.",
      });
    } catch (error) {
      console.error('Organization Excel export error:', error);
      toast({
        title: "내보내기 실패",
        description: "엑셀 파일 생성 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // 사용자 파일 업로드 핸들러
  const handleUserFileUpload = async () => {
    if (selectedUserFiles.length === 0) {
      toast({
        title: "파일을 선택해주세요",
        description: "업로드할 사용자 파일을 먼저 선택해주세요.",
        variant: "destructive",
      });
      return;
    }

    setIsUserFileUploading(true);
    setUserFileUploadProgress(0);

    try {
      let successCount = 0;
      let errorCount = 0;
      const totalFiles = selectedUserFiles.length;

      for (let i = 0; i < totalFiles; i++) {
        const file = selectedUserFiles[i];
        
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('overwriteExisting', overwriteExisting.toString());
          formData.append('sendWelcome', sendWelcome.toString());


          const response = await fetch('/api/admin/users/upload', {
            method: 'POST',
            body: formData,
          });

          if (!response.ok) {
            throw new Error(`Upload failed for ${file.name}`);
          }

          successCount++;
        } catch (error) {
          errorCount++;
          console.error(`사용자 파일 업로드 실패: ${file.name}`, error);
        }

        // 진행률 업데이트
        setUserFileUploadProgress(((i + 1) / totalFiles) * 100);
      }

      if (successCount > 0) {
        toast({
          title: "업로드 완료",
          description: `${successCount}개 파일이 성공적으로 처리되었습니다.${errorCount > 0 ? ` (${errorCount}개 실패)` : ''}`,
        });
        
        // Real-time refresh of both user list and user files
        queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
        queryClient.invalidateQueries({ queryKey: ['/api/admin/user-files'] });
        
        // Also refresh organization data if users have organization affiliations
        queryClient.invalidateQueries({ queryKey: ['/api/admin/organizations'] });
      }

      if (errorCount > 0 && successCount === 0) {
        toast({
          title: "업로드 실패",
          description: "모든 파일 업로드에 실패했습니다.",
          variant: "destructive",
        });
      }
      
      setSelectedUserFiles([]);
      setIsFileUploadDialogOpen(false);
      
    } catch (error) {
      toast({
        title: "업로드 실패",
        description: "사용자 파일 업로드 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsUserFileUploading(false);
      setUserFileUploadProgress(0);
    }
  };

  // 샘플 사용자 파일 다운로드 핸들러
  const handleDownloadSampleFile = () => {
    const csvContent = `username,firstName,lastName,email,userType
2024001001,김,학생,kim.student@example.com,student
2024001002,이,철수,lee.cs@example.com,student
prof001,박,교수,park.prof@example.com,faculty
admin001,최,관리자,choi.admin@example.com,faculty`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'sample_users.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 샘플 조직 카테고리 파일 다운로드 핸들러
  const handleDownloadOrgSampleFile = () => {
    const csvContent = `조직명,상위 조직,하위 조직,세부 조직
컴퓨터공학과,공과대학,공학부,컴퓨터공학과
기계공학과,공과대학,공학부,기계공학과
국어국문학과,인문대학,문학부,국어국문학과
경영학과,경영대학,경영학부,경영학과`;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'sample_organizations.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // 문서 업로드 핸들러 (다중 파일 지원)
  const handleDocumentUpload = async () => {
    if (selectedDocumentFiles.length === 0) {
      toast({
        title: "파일을 선택해주세요",
        description: "업로드할 문서 파일을 먼저 선택해주세요.",
        variant: "destructive",
      });
      return;
    }

    setIsDocumentUploading(true);
    setDocumentUploadProgress(0);

    try {
      let successCount = 0;
      let errorCount = 0;
      const totalFiles = selectedDocumentFiles.length;

      for (let i = 0; i < totalFiles; i++) {
        const file = selectedDocumentFiles[i];
        
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('type', documentUploadType);
          formData.append('description', documentUploadDescription || '관리자 업로드 문서');
          formData.append('isVisibleToUsers', documentVisibility.toString());

          const response = await fetch('/api/admin/documents/upload', {
            method: 'POST',
            body: formData,
          });

          const responseData = await response.json();
          console.log(`업로드 응답:`, responseData);

          if (!response.ok) {
            throw new Error(responseData.message || `Upload failed for ${file.name}`);
          }

          successCount++;
        } catch (error) {
          errorCount++;
          console.error(`파일 업로드 실패: ${file.name}`, error);
        }

        // 진행률 업데이트
        setDocumentUploadProgress(((i + 1) / totalFiles) * 100);
      }

      if (successCount > 0) {
        toast({
          title: "업로드 완료",
          description: `${successCount}개 파일이 성공적으로 업로드되었습니다.${errorCount > 0 ? ` (${errorCount}개 실패)` : ''}`,
        });
        
        // 문서 목록 새로고침
        queryClient.invalidateQueries({
          queryKey: ['/api/admin/documents']
        });
      }

      if (errorCount > 0 && successCount === 0) {
        toast({
          title: "업로드 실패",
          description: "모든 파일 업로드에 실패했습니다.",
          variant: "destructive",
        });
      }
      
      // 성공 시에만 파일 목록과 다이얼로그 닫기
      if (successCount > 0) {
        setSelectedDocumentFiles([]);
        setDocumentUploadType('기타');
        setDocumentUploadDescription('');
        setDocumentVisibility(true);
        setIsDocumentUploadDialogOpen(false);
      }
      
    } catch (error) {
      toast({
        title: "업로드 실패",
        description: "문서 업로드 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsDocumentUploading(false);
      setDocumentUploadProgress(0);
    }
  };

  // 문서 재처리 mutation
  const documentReprocessMutation = useMutation({
    mutationFn: async (documentId: number) => {
      const response = await apiRequest("POST", `/api/admin/documents/${documentId}/reprocess`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/documents'] });
      toast({
        title: "재처리 완료",
        description: "문서 텍스트가 성공적으로 재추출되었습니다.",
      });
      setIsDocumentDetailOpen(false);
    },
    onError: (error: Error) => {
      console.error('Document reprocess error:', error);
      toast({
        title: "재처리 실패",
        description: "문서 재처리에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  // 조직 파일 삭제 뮤테이션
  const deleteOrgFileMutation = useMutation({
    mutationFn: async (fileName: string) => {
      const response = await apiRequest("DELETE", `/api/admin/organization-files/${encodeURIComponent(fileName)}`);
      return response.json();
    },
    onSuccess: () => {
      refetchOrgFiles();
      toast({
        title: "파일 삭제 완료",
        description: "조직 파일이 성공적으로 삭제되었습니다.",
      });
    },
    onError: (error: Error) => {
      console.error('조직 파일 삭제 오류:', error);
      toast({
        title: "삭제 실패",
        description: "파일 삭제에 실패했습니다.",
        variant: "destructive",
      });
    },
  });





  // 에이전트 수정 뮤테이션
  const updateAgentMutation = useMutation({
    mutationFn: async (data: { id: number; [key: string]: any }) => {
      const payload = {
        ...data,
        isActive: data.status === "active",
      };
      const response = await apiRequest("PUT", `/api/admin/agents/${data.id}`, payload);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/agents'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agents'] });
      queryClient.invalidateQueries({ queryKey: ['/api/agents/managed'] });
      toast({
        title: "성공",
        description: "에이전트 정보가 수정되었습니다.",
      });
      setIsAgentDetailDialogOpen(false);
      setSelectedAgent(null);
    },
    onError: (error: Error) => {
      toast({
        title: "오류",
        description: "에이전트 수정에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  // 아이콘 컴포넌트 가져오기 함수
  const getIconComponent = (iconName: string) => {
    switch (iconName) {
      case 'User': return '👤';
      case 'Bot': return '🤖';
      case 'GraduationCap': return '🎓';
      case 'Book': return '📚';
      case 'School': return '🏫';
      case 'Users': return '👥';
      case 'Briefcase': return '💼';
      case 'Settings': return '⚙️';
      case 'Heart': return '❤️';
      case 'Star': return '⭐';
      default: return '👤';
    }
  };

  const openAgentDetailDialog = (agent: Agent) => {
    setSelectedAgent(agent);
    
    // 폼에 에이전트 데이터 설정
    agentForm.reset({
      name: agent.name || '',
      category: agent.category || '',
      description: agent.description || '',
      upperCategory: (agent as any).upperCategory || '',
      lowerCategory: (agent as any).lowerCategory || '',
      detailCategory: (agent as any).detailCategory || '',
      personaNickname: (agent as any).personaNickname || '',
      speechStyle: (agent as any).speechStyle || '',
      personality: (agent as any).personality || '',
      llmModel: (agent as any).llmModel || 'gpt-4o',
      chatbotType: (agent as any).chatbotType || 'doc-fallback-llm',
      visibility: (agent as any).visibility || 'public',
      isActive: agent.isActive || false,
    });
    
    // 관리자 선택 상태 초기화
    setSelectedAgentManagers([]);
    setSelectedDocumentManagers([]);
    setSelectedQaManagers([]);
    setSelectedFiles([]);
    
    // 기본 정보 탭으로 시작
    setAgentCreationTab('basic');
    setIsAgentDetailDialogOpen(true);
  };

  const openNewAgentDialog = () => {
    // 새 에이전트 생성 폼 초기화
    agentForm.reset();
    setSelectedAgentManagers([]);
    setSelectedDocumentManagers([]);
    setSelectedQaManagers([]);
    setSelectedFiles([]);
    setManagerSearchQuery('');
    setAgentCreationTab('basic');
    setIsAgentDialogOpen(true);
  };



  // 에이전트 삭제 뮤테이션
  const deleteAgentMutation = useMutation({
    mutationFn: async (agentId: number) => {
      const response = await fetch(`/api/admin/agents/${agentId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete agent');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/agents'] });
      toast({
        title: "성공",
        description: "에이전트가 성공적으로 삭제되었습니다.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "오류",
        description: error.message || "에이전트 삭제 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/logout', {
        method: 'POST',
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Logout failed');
    },
    onSuccess: () => {
      window.location.href = '/auth';
    }
  });

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  // 문서-에이전트 연결 업데이트 mutation
  const updateDocumentAgentConnectionsMutation = useMutation({
    mutationFn: async ({ documentId, connectedAgents }: { documentId: string, connectedAgents: number[] }) => {
      const response = await fetch(`/api/admin/documents/${documentId}/agents`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ connectedAgents }),
      });
      if (!response.ok) throw new Error('Failed to update document connections');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/documents'] });
      toast({
        title: "성공",
        description: "문서-에이전트 연결이 업데이트되었습니다.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "오류", 
        description: error.message || "연결 업데이트 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 문서 삭제 뮤테이션
  const deleteDocumentMutation = useMutation({
    mutationFn: async (documentId: number) => {
      const response = await fetch(`/api/admin/documents/${documentId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete document');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/documents'] });
      setIsDocumentDetailOpen(false);
      toast({
        title: "삭제 완료",
        description: "문서가 성공적으로 삭제되었습니다.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "삭제 실패",
        description: error.message || "문서 삭제 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 문서 가시성 업데이트 뮤테이션
  const updateDocumentVisibilityMutation = useMutation({
    mutationFn: async ({ documentId, isVisible }: { documentId: number; isVisible: boolean }) => {
      const response = await fetch(`/api/documents/${documentId}/visibility`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ isVisible }),
      });
      if (!response.ok) throw new Error('Failed to update document visibility');
      return response.json();
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/documents'] });
      toast({
        title: "가시성 업데이트 완료",
        description: `문서가 일반 사용자에게 ${variables.isVisible ? '표시' : '숨김'} 처리되었습니다.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "가시성 업데이트 실패",
        description: error.message || "문서 가시성 업데이트 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    },
  });

  // 문서 정보 업데이트 mutation
  const updateDocumentMutation = useMutation({
    mutationFn: async (data: { id: string; status: string; type: string; description: string; connectedAgents: number[]; isVisibleToUsers?: boolean }) => {
      const response = await fetch(`/api/admin/documents/${data.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          status: data.status,
          type: data.type,
          description: data.description,
          connectedAgents: data.connectedAgents,
          isVisibleToUsers: data.isVisibleToUsers,
        }),
      });
      
      if (!response.ok) {
        throw new Error('문서 정보 업데이트 실패');
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/documents'] });
      
      toast({
        title: "성공",
        description: "문서 정보가 저장되었습니다.",
      });
      setIsDocumentDetailOpen(false);
      setDocumentDetailData(null);
    },
    onError: (error: Error) => {
      toast({
        title: "오류",
        description: "문서 정보 저장에 실패했습니다.",
        variant: "destructive",
      });
    },
  });

  // 문서 미리보기 핸들러
  const handleDocumentPreview = async (document: any) => {
    try {
      console.log('문서 미리보기 요청:', document.id, document.name);
      
      const response = await fetch(`/api/admin/documents/${document.id}/preview`);
      if (!response.ok) {
        throw new Error(`미리보기 실패: ${response.status}`);
      }
      
      // 서버에서 HTML 응답을 받아서 새 창에 직접 표시
      const htmlContent = await response.text();
      
      const previewWindow = window.open('', '_blank', 'width=900,height=700,scrollbars=yes');
      if (previewWindow) {
        previewWindow.document.write(htmlContent);
        previewWindow.document.close();
        
        toast({
          title: "미리보기 열림",
          description: "새 창에서 문서를 확인할 수 있습니다.",
        });
      } else {
        throw new Error('팝업 창을 열 수 없습니다. 팝업 차단을 해제해주세요.');
      }
      
    } catch (error) {
      console.error('문서 미리보기 오류:', error);
      toast({
        title: "미리보기 실패",
        description: error instanceof Error ? error.message : "문서 미리보기 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // 문서 다운로드 핸들러 (실제 파일 다운로드)
  const handleDocumentDownload = async (doc: any) => {
    try {
      console.log(`Starting download for document: ${doc.name} (ID: ${doc.id})`);
      
      const response = await fetch(`/api/admin/documents/${doc.id}/download`, {
        method: 'GET',
        credentials: 'include',
        headers: {
          'Accept': '*/*',
        }
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Download failed:', response.status, errorText);
        throw new Error(`다운로드 실패: ${response.status}`);
      }
      
      const contentType = response.headers.get('content-type');
      const contentLength = response.headers.get('content-length');
      console.log(`Download response: ${contentType}, ${contentLength} bytes`);
      
      const blob = await response.blob();
      console.log(`Blob created: ${blob.size} bytes, type: ${blob.type}`);
      
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.name || `문서_${doc.id}`;
      link.style.display = 'none';
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      
      // Cleanup
      setTimeout(() => {
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }, 100);
      
      toast({
        title: "다운로드 완료",
        description: `"${doc.name}"이 성공적으로 다운로드되었습니다.`,
      });
      
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "다운로드 실패", 
        description: error instanceof Error ? error.message : "문서 다운로드 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // 문서 삭제 핸들러
  const handleDocumentDelete = (document: any) => {
    if (window.confirm(`"${document.name}" 문서를 정말 삭제하시겠습니까?`)) {
      deleteDocumentMutation.mutate(document.id);
    }
  };

  // 사용자 파일 삭제 핸들러
  const handleUserFileDelete = async (fileId: string, fileName: string) => {
    if (!window.confirm(`"${fileName}" 파일을 정말 삭제하시겠습니까?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/admin/user-files/${fileId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete user file');
      }
      
      await refetchUserFiles();
      
      toast({
        title: "파일 삭제 완료",
        description: "사용자 파일이 성공적으로 삭제되었습니다.",
      });
    } catch (error) {
      toast({
        title: "삭제 실패",
        description: error instanceof Error ? error.message : "파일 삭제 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    }
  };

  // 에이전트 파일 업로드 핸들러
  const handleAgentFileUpload = async () => {
    if (selectedFiles.length === 0) {
      toast({
        title: "파일을 선택해주세요",
        description: "업로드할 문서 파일을 먼저 선택해주세요.",
        variant: "destructive",
      });
      return;
    }

    if (!selectedAgent) {
      toast({
        title: "에이전트를 선택해주세요",
        description: "문서를 업로드할 에이전트를 선택해주세요.",
        variant: "destructive",
      });
      return;
    }

    if (!agentDocumentType) {
      toast({
        title: "문서 종류를 선택해주세요",
        description: "업로드할 문서의 종류를 선택해주세요.",
        variant: "destructive",
      });
      return;
    }

    setIsAgentFileUploading(true);
    setAgentFileUploadProgress(0);

    try {
      let successCount = 0;
      let errorCount = 0;
      const totalFiles = selectedFiles.length;

      for (let i = 0; i < totalFiles; i++) {
        const file = selectedFiles[i];
        
        try {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('agentId', selectedAgent.id.toString());
          formData.append('documentType', agentDocumentType);
          formData.append('description', agentDocumentDescription || '');

          const response = await fetch('/api/admin/documents/upload', {
            method: 'POST',
            body: formData,
            credentials: 'include',
          });

          if (!response.ok) {
            throw new Error(`Upload failed for ${file.name}`);
          }

          successCount++;
        } catch (error) {
          errorCount++;
          console.error(`에이전트 파일 업로드 실패: ${file.name}`, error);
        }

        // 진행률 업데이트
        setAgentFileUploadProgress(((i + 1) / totalFiles) * 100);
      }

      if (successCount > 0) {
        toast({
          title: "업로드 완료",
          description: `${successCount}개 파일이 성공적으로 업로드되었습니다.${errorCount > 0 ? ` (${errorCount}개 실패)` : ''}`,
        });
        
        // 실시간 캐시 무효화 - 모든 문서 관련 캐시 새로고침
        await queryClient.invalidateQueries({ queryKey: ['/api/admin/documents'] });
        await queryClient.invalidateQueries({ queryKey: ['/api/admin/documents', selectedAgent.id] });
        await queryClient.invalidateQueries({ queryKey: ['/api/admin/agents'] });
        
        // ChatInterface의 에이전트 문서 캐시도 무효화
        await queryClient.invalidateQueries({ queryKey: [`/api/agents/${selectedAgent.id}/documents`] });
        
        // 추가적인 강제 새로고침 - await 사용하여 즉시 새로고침
        await queryClient.refetchQueries({ queryKey: ['/api/admin/documents'] });
        await queryClient.refetchQueries({ queryKey: ['/api/admin/documents', selectedAgent.id] });
        await queryClient.refetchQueries({ queryKey: [`/api/agents/${selectedAgent.id}/documents`] });
        
        // 추가 대기 시간으로 캐시 동기화 보장
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // 업로드된 문서를 목록에 추가
        const newUploadedDocs = selectedFiles
          .slice(0, successCount)
          .map((file, index) => ({
            id: Date.now() + index,
            originalName: file.name,
            type: agentDocumentType,
            description: agentDocumentDescription || '설명 없음',
            visible: agentDocumentVisible,
            uploadDate: new Date().toLocaleDateString('ko-KR'),
            size: file.size
          }));
        
        setUploadedAgentDocuments(prev => [...prev, ...newUploadedDocs]);
        
        // 선택된 파일과 입력값 초기화
        setSelectedFiles([]);
        setAgentDocumentType('기타');
        setAgentDocumentDescription('');
        
        // 파일 입력 필드 초기화
        if (agentFileInputRef.current) {
          agentFileInputRef.current.value = '';
        }
      }

      if (errorCount > 0 && successCount === 0) {
        toast({
          title: "업로드 실패",
          description: "모든 파일 업로드에 실패했습니다.",
          variant: "destructive",
        });
      }
      
    } catch (error) {
      toast({
        title: "업로드 실패",
        description: "에이전트 파일 업로드 중 오류가 발생했습니다.",
        variant: "destructive",
      });
    } finally {
      setIsAgentFileUploading(false);
      setAgentFileUploadProgress(0);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 master-admin-mobile">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b sticky top-0 z-50 pt-safe pt-4 sm:pt-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
                <Shield className="w-6 h-6 md:w-8 md:h-8 text-blue-600" />
                <div>
                  <h1 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white whitespace-nowrap overflow-hidden text-ellipsis">{t('admin.title')}</h1>
                  <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 hidden sm:block whitespace-nowrap overflow-hidden text-ellipsis">
                    {t('admin.subtitle')}
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2 sm:space-x-4">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => window.open('/', '_blank')}
                  className="text-xs sm:text-sm px-2 sm:px-3 py-1 sm:py-2"
                >
                  <span className="hidden sm:inline">{t('admin.chatbot')}</span>
                  <span className="sm:hidden">{t('admin.chatbot')}</span>
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleLogout}
                  className="text-xs sm:text-sm px-2 sm:px-3 py-1 sm:py-2"
                >
                  <LogOut className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                  <span className="hidden sm:inline">{t('admin.logout')}</span>
                  <span className="sm:hidden">{t('admin.logout')}</span>
                </Button>
              </div>
            </div>
          </div>
        </header>
        
      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 md:py-8 pt-8 md:pt-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="admin-tabs-responsive">
            <TabsTrigger value="dashboard" className="admin-tab-trigger">
              <BarChart3 className="admin-tab-icon" />
              <span className="hidden sm:inline">{t('admin.dashboard')}</span>
              <span className="sm:hidden">{t('admin.dashboard')}</span>
            </TabsTrigger>
            <TabsTrigger value="categories" className="admin-tab-trigger">
              <Database className="admin-tab-icon" />
              <span className="hidden sm:inline">{t('admin.categories')}</span>
              <span className="sm:hidden">{t('nav.organizations')}</span>
            </TabsTrigger>
            <TabsTrigger value="users" className="admin-tab-trigger">
              <Users className="admin-tab-icon" />
              <span className="hidden sm:inline">{t('admin.users')}</span>
              <span className="sm:hidden">{t('nav.users')}</span>
            </TabsTrigger>
            <TabsTrigger value="agents" className="admin-tab-trigger">
              <Bot className="admin-tab-icon" />
              <span className="hidden sm:inline">{t('admin.agents')}</span>
              <span className="sm:hidden">{t('nav.agents')}</span>
            </TabsTrigger>
            <TabsTrigger value="documents" className="admin-tab-trigger">
              <FileText className="admin-tab-icon" />
              <span className="hidden sm:inline">{t('admin.documents')}</span>
              <span className="sm:hidden">{t('nav.documents')}</span>
            </TabsTrigger>
            <TabsTrigger value="conversations" className="admin-tab-trigger">
              <MessageSquare className="admin-tab-icon" />
              <span className="hidden sm:inline">질문 응답 로그</span>
              <span className="sm:hidden">{t('nav.qa')}</span>
            </TabsTrigger>
            <TabsTrigger value="tokens" className="admin-tab-trigger">
              <Zap className="admin-tab-icon" />
              <span className="hidden sm:inline">{t('admin.tokens')}</span>
              <span className="sm:hidden">{t('nav.tokens')}</span>
            </TabsTrigger>

          </TabsList>

          {/* 대시보드 */}
          <TabsContent value="dashboard" className="space-y-4">
            {/* 상단 주요 지표 - 6개 카드를 2행으로 배치 */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <Card className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">{t('admin.totalUsers')}</div>
                    <div className="text-lg font-bold">{stats?.totalUsers || 0}</div>
                    <div className="text-xs text-[#16a34a]">{t('admin.activeUsers')}: {stats?.activeUsers || 0}</div>
                  </div>
                  <Users className="h-5 w-5 text-muted-foreground" />
                </div>
              </Card>

              <Card className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">{t('admin.totalAgents')}</div>
                    <div className="text-lg font-bold">{stats?.totalAgents || 0}</div>
                    <div className="text-xs text-[#16a34a]">{t('admin.activeAgents')}: {stats?.activeAgents || 0}</div>
                  </div>
                  <Bot className="h-5 w-5 text-muted-foreground" />
                </div>
              </Card>

              <Card className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">{t('admin.totalConversations')}</div>
                    <div className="text-lg font-bold">{stats?.totalConversations || 0}</div>
                    <div className="text-xs text-[#16a34a]">{t('admin.totalMessages')}: {stats?.totalMessages || 0}</div>
                  </div>
                  <MessageSquare className="h-5 w-5 text-muted-foreground" />
                </div>
              </Card>

              <Card className="p-3 border-blue-200 bg-blue-50 dark:bg-blue-900/20">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-blue-600 mb-1">{t('admin.todayActivity')}</div>
                    <div className="text-lg font-bold text-blue-900 dark:text-blue-100">{stats?.todayMessages || 0}</div>
                    <div className="text-xs text-blue-700 dark:text-blue-300">{t('admin.weeklyGrowth')}: +{stats?.weeklyGrowth || 0}%</div>
                  </div>
                  <Activity className="h-5 w-5 text-blue-600" />
                </div>
              </Card>

              <Card className="p-3 border-green-200 bg-green-50 dark:bg-green-900/20">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-green-600 mb-1">{t('admin.todayQuestionsTitle')}</div>
                    <div className="text-lg font-bold text-green-900 dark:text-green-100">247</div>
                    <div className="text-xs text-green-700 dark:text-green-300">+12%</div>
                  </div>
                  <MessageSquare className="h-5 w-5 text-green-600" />
                </div>
              </Card>

              <Card className="p-3 border-green-200 bg-green-50 dark:bg-green-900/20">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-green-600 mb-1">{t('admin.avgResponseTimeTitle')}</div>
                    <div className="text-lg font-bold text-green-900 dark:text-green-100">2.3초</div>
                    <div className="text-xs text-green-700 dark:text-green-300">-0.3초</div>
                  </div>
                  <Clock className="h-5 w-5 text-green-600" />
                </div>
              </Card>
            </div>

            {/* 하단 부가 지표 - 4개 카드를 1행으로 배치 */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card className="p-3 border-green-200 bg-green-50 dark:bg-green-900/20">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-green-600 mb-1">{t('admin.responseSuccessTitle')}</div>
                    <div className="text-lg font-bold text-green-900 dark:text-green-100">96.8%</div>
                    <div className="text-xs text-green-700 dark:text-green-300">{t('admin.dailyImprovement')}</div>
                  </div>
                  <CheckCircle className="h-5 w-5 text-green-600" />
                </div>
              </Card>

              <Card className="p-3 border-orange-200 bg-orange-50 dark:bg-orange-900/20">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-orange-600 mb-1">{t('admin.tokenDailyAvgTitle')}</div>
                    <div className="text-lg font-bold text-orange-900 dark:text-orange-100">2.6K</div>
                    <div className="text-xs text-orange-700 dark:text-orange-300">{t('admin.weeklyCompared')}</div>
                  </div>
                  <Zap className="h-5 w-5 text-orange-600" />
                </div>
              </Card>

              <Card className="p-3 border-orange-200 bg-orange-50 dark:bg-orange-900/20">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-orange-600 mb-1">{t('admin.tokenEstimatedCostTitle')}</div>
                    <div className="text-lg font-bold text-orange-900 dark:text-orange-100">₩6,761</div>
                    <div className="text-xs text-orange-700 dark:text-orange-300">{t('admin.monthlyEstimated')}</div>
                  </div>
                  <DollarSign className="h-5 w-5 text-orange-600" />
                </div>
              </Card>

              <Card className="p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">문서 총 용량</div>
                    <div className="text-lg font-bold">0.1M</div>
                    <div className="text-xs text-muted-foreground">토큰</div>
                  </div>
                  <FileText className="h-5 w-5 text-muted-foreground" />
                </div>
              </Card>
            </div>

            {/* 하단 인기 질문과 시스템 상태 - 1행으로 배치 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* 인기 질문 TOP 5 카드 - 보라색 계열 */}
              <Card className="border-purple-200 bg-purple-50 dark:bg-purple-900/20 p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm text-purple-800 dark:text-purple-200">{t('admin.popularQuestionsTop5')}</h3>
                  <TrendingUp className="h-4 w-4 text-purple-600" />
                </div>
                {popularQuestionsLoading ? (
                  <div className="text-center py-2">
                    <div className="text-sm text-muted-foreground">{t('admin.loading')}</div>
                  </div>
                ) : popularQuestionsError ? (
                  <div className="text-center py-2">
                    <div className="text-sm text-red-500">{t('admin.dataLoadError')}</div>
                  </div>
                ) : popularQuestions && popularQuestions.length > 0 ? (
                  <div className="space-y-2">
                    {popularQuestions.slice(0, 5).map((question: any) => (
                      <div key={question.rank} className="flex items-center justify-between p-2 bg-white/60 dark:bg-gray-800/60 rounded">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2 mb-1">
                            <Badge variant="outline" className="text-xs font-bold">#{question.rank}</Badge>
                            <span className="text-xs text-muted-foreground truncate">{question.agentName}</span>
                          </div>
                          <p className="text-xs font-medium text-gray-900 dark:text-gray-100 line-clamp-1">
                            {question.question}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0 ml-2">
                          <div className="text-sm font-bold text-[#16a34a]">{question.count}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-2">
                    <div className="text-sm text-muted-foreground">{t('admin.noQuestionData')}</div>
                  </div>
                )}
              </Card>

              {/* 시스템 상태 */}
              <Card className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-sm">{t('admin.systemStatus')}</h3>
                  <div className="h-2 w-2 bg-green-500 rounded-full"></div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs">{t('admin.database')}</span>
                    <Badge variant="default" className="bg-green-100 text-green-800 text-xs px-2 py-0">
                      {t('admin.status.healthy')}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs">{t('admin.openaiApi')}</span>
                    <Badge variant="default" className="bg-green-100 text-green-800 text-xs px-2 py-0">
                      {t('admin.status.healthy')}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs">{t('admin.sessionStore')}</span>
                    <Badge variant="default" className="bg-green-100 text-green-800 text-xs px-2 py-0">
                      {t('admin.status.healthy')}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between py-1">
                    <span className="text-xs">{t('admin.fileUpload')}</span>
                    <Badge variant="default" className="bg-green-100 text-green-800 text-xs px-2 py-0">
                      {t('admin.status.healthy')}
                    </Badge>
                  </div>
                </div>
              </Card>
            </div>
          </TabsContent>

          {/* 사용자 관리 */}
          <TabsContent value="users" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">{t('admin.userManagement')}</h2>
              <div className="flex space-x-2">
                <Button 
                  variant="outline"
                  onClick={handleExcelExport}
                  className="flex items-center space-x-2"
                >
                  <Download className="w-4 h-4" />
                  <span>{t('user.downloadUserList')}</span>
                </Button>
              </div>
            </div>

            {/* 사용자 관리 액션 버튼들 */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <Card 
                className="border-blue-200 bg-blue-50 dark:bg-blue-900/20 cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => setIsLmsDialogOpen(true)}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center">
                    <Database className="w-5 h-5 mr-2 text-blue-600" />
                    {t('user.lmsIntegrationRecommended')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {t('user.lmsIntegrationDesc')}
                  </p>
                </CardContent>
              </Card>

              <Card 
                className="border-green-200 bg-green-50 dark:bg-green-900/20 cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => setIsFileUploadDialogOpen(true)}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center">
                    <FileText className="w-5 h-5 mr-2 text-green-600" />
                    {t('user.fileUploadAction')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    파일을 업로드해 여러 사용자를 일괄 등록합니다.
                  </p>
                </CardContent>
              </Card>

              <Card 
                className="border-orange-200 bg-orange-50 dark:bg-orange-900/20 cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => setIsNewUserDialogOpen(true)}
              >
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center">
                    <Plus className="w-5 h-5 mr-2 text-orange-600" />
                    {t('user.addNewUser')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {t('user.addNewUserDesc')}
                  </p>
                </CardContent>
              </Card>
            </div>



            {/* 사용자 검색 및 필터링 */}
            <div className="bg-white dark:bg-gray-800 rounded-lg border p-6 space-y-4">
              <CardTitle className="font-semibold tracking-tight text-[20px]">{t('user.userSearch')}</CardTitle>
              
              {/* 조직 필터 */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 block">상위 조직</Label>
                  <Select value={selectedUniversity} onValueChange={handleUpperCategoryChange}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder={t('org.selectOption')} />
                    </SelectTrigger>
                    <SelectContent className="z-[10000]">
                      <SelectItem value="all">{t('org.all')}</SelectItem>
                      {upperCategories.map((category, index) => (
                        <SelectItem key={`upper-${category}-${index}`} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 block">하위 조직</Label>
                  <Select 
                    value={selectedCollege} 
                    onValueChange={handleLowerCategoryChange}
                    disabled={selectedUniversity === 'all'}
                  >
                    <SelectTrigger className={`h-10 ${selectedUniversity === 'all' ? 'opacity-50 cursor-not-allowed' : ''}`}>
                      <SelectValue placeholder={t('org.selectOption')} />
                    </SelectTrigger>
                    <SelectContent className="z-[10000]">
                      <SelectItem value="all">{t('org.all')}</SelectItem>
                      {lowerCategories.map((category, index) => (
                        <SelectItem key={`lower-${category}-${index}`} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 block">세부 조직</Label>
                  <Select 
                    value={selectedDepartment} 
                    onValueChange={handleDetailCategoryChange}
                    disabled={selectedCollege === 'all' || selectedUniversity === 'all'}
                  >
                    <SelectTrigger className={`h-10 ${selectedCollege === 'all' || selectedUniversity === 'all' ? 'opacity-50 cursor-not-allowed' : ''}`}>
                      <SelectValue placeholder={t('org.selectOption')} />
                    </SelectTrigger>
                    <SelectContent className="z-[10000]">
                      <SelectItem value="all">{t('org.all')}</SelectItem>
                      {detailCategories.map((category, index) => (
                        <SelectItem key={`detail-${category}-${index}`} value={category}>
                          {category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Button onClick={resetFilters} className="h-10 w-full">
                    {t('org.resetFilters')}
                  </Button>
                </div>
              </div>

              {/* 상태 및 시스템 역할 필터 */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 block">{t('admin.status')}</Label>
                  <Select value={selectedDocumentType} onValueChange={(value) => {
                    setSelectedDocumentType(value);
                    executeSearch();
                  }}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder={t('org.selectOption')} />
                    </SelectTrigger>
                    <SelectContent className="z-[10000]">
                      <SelectItem value="all">{t('org.all')}</SelectItem>
                      <SelectItem value="active">활성</SelectItem>
                      <SelectItem value="inactive">비활성</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-sm font-medium text-gray-700 mb-2 block">{t('user.systemRole')}</Label>
                  <Select value={selectedDocumentPeriod} onValueChange={(value) => {
                    setSelectedDocumentPeriod(value);
                    executeSearch();
                  }}>
                    <SelectTrigger className="h-10">
                      <SelectValue placeholder={t('org.selectOption')} />
                    </SelectTrigger>
                    <SelectContent className="z-[10000]">
                      <SelectItem value="all">{t('org.all')}</SelectItem>
                      <SelectItem value="user">일반 사용자</SelectItem>
                      <SelectItem value="agent_admin">에이전트 관리자</SelectItem>
                      <SelectItem value="operation_admin">운영관리자</SelectItem>
                      <SelectItem value="master_admin">마스터 관리자</SelectItem>
                      <SelectItem value="external">외부 사용자</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="col-span-2">
                  <Label className="text-sm font-medium text-gray-700 mb-2 block">{t('admin.searchKeyword')}</Label>
                  <div className="flex space-x-2">
                    <Input
                      placeholder={t('admin.searchPlaceholder')}
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && executeSearch()}
                      className="h-10 flex-1"
                    />
                    <Button onClick={executeSearch} className="h-10 px-6">{t('admin.searchButton')}</Button>
                  </div>
                </div>
              </div>
              
              {/* 검색 결과 표시 - 숨김 처리됨 */}
            </div>

            {/* 사용자 목록 테이블 */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="font-semibold tracking-tight text-[20px]">{t('admin.userListTitle')}</CardTitle>
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  전체 {filteredUsers?.length || 0}개 사용자 중 {((userCurrentPage - 1) * ITEMS_PER_PAGE) + 1}-{Math.min(userCurrentPage * ITEMS_PER_PAGE, filteredUsers?.length || 0)}개 표시
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-800">
                      <tr>
                        <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {t('admin.user')}
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {t('admin.organization')}
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {t('admin.positionRole')}
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {t('admin.email')}
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {t('admin.status')}
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          {t('admin.edit')}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                      {filteredUsers?.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-6 py-12 text-center">
                            <div className="text-gray-500 dark:text-gray-400">
                              <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                              <p className="text-lg font-medium mb-2">{t('admin.noSearchResults')}</p>
                              <p className="text-sm">
                                {t('admin.noSearchResultsDesc')}
                              </p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        paginatedUsers?.map((user) => (
                          <tr 
                            key={user.id} 
                            className={`hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer transition-colors duration-150 ${
                              !user.isActive ? 'bg-gray-50 dark:bg-gray-800/50 opacity-75' : ''
                            }`}
                            onClick={() => {
                              openUserDetailDialog(user);
                            }}
                          >
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center mr-3">
                                  <User className="w-5 h-5 text-gray-500" />
                                </div>
                                <div>
                                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                                    {(user as any).name || 
                                     `${user.firstName || ''} ${user.lastName || ''}`.trim() || 
                                     user.username}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    <span>{user.username}</span>
                                    {user.email && (
                                      <span className="ml-2 text-blue-600">✓</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                              <div>
                                <div className="font-medium">{(user as any).upperCategory || '미분류'}</div>
                                <div className="text-xs text-gray-400">
                                  {(user as any).lowerCategory || '미분류'} / {(user as any).detailCategory || '미분류'}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                              <div className="space-y-1">
                                <div className="font-medium text-gray-900 dark:text-white">
                                  {(user as any).position || '일반 구성원'}
                                </div>
                                <div className="text-xs text-blue-600 dark:text-blue-400">
                                  {user.role === 'master_admin' ? '마스터 관리자' :
                                   user.role === 'operation_admin' ? '운영 관리자' :
                                   user.role === 'category_admin' ? '카테고리 관리자' :
                                   user.role === 'agent_admin' ? '에이전트 관리자' :
                                   user.role === 'qa_admin' ? 'QA 관리자' :
                                   user.role === 'doc_admin' ? '문서 관리자' :
                                   user.role === 'external' ? '외부 사용자' : '일반 사용자'}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center">
                              <div className="max-w-48 truncate">
                                {user.email || `${user.username}@university.ac.kr`}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <Badge 
                                variant={
                                  (user as any).status === 'active' ? 'default' :
                                  (user as any).status === 'inactive' ? 'secondary' :
                                  (user as any).status === 'locked' ? 'destructive' :
                                  (user as any).status === 'pending' ? 'outline' : 'secondary'
                                }
                                className={
                                  (user as any).status === 'active' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' :
                                  (user as any).status === 'inactive' ? 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300' :
                                  (user as any).status === 'locked' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300' :
                                  (user as any).status === 'pending' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' : 'bg-gray-100 text-gray-800'
                                }
                              >
                                {(user as any).status === 'active' ? '활성' :
                                 (user as any).status === 'inactive' ? '비활성' :
                                 (user as any).status === 'locked' ? '잠금' :
                                 (user as any).status === 'pending' ? '대기' : '활성'}
                              </Badge>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                              <div className="flex justify-center">
                                <Button 
                                  variant="outline" 
                                  size="sm" 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openUserDetailDialog(user);
                                  }}
                                  className="hover:bg-blue-50 hover:text-blue-600"
                                  title="사용자 정보 수정"
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* 페이지네이션 */}
            {hasSearched && totalUserPages > 1 && (
              <PaginationComponent
                currentPage={userCurrentPage}
                totalPages={totalUserPages}
                onPageChange={setUserCurrentPage}
                totalItems={filteredSortedUsers.length}
                itemsPerPage={ITEMS_PER_PAGE}
                itemName="사용자"
                showItemCount={false}
              />
            )}
          </TabsContent>

          {/* 에이전트 관리 */}
          <TabsContent value="agents" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">에이전트 관리</h2>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  onClick={exportAgentsToExcel}
                  disabled={exportAgentsMutation.isPending}
                  className="flex items-center space-x-2"
                >
                  {exportAgentsMutation.isPending ? (
                    <>
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600"></span>
                      <span>다운로드 중...</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>에이전트 목록 다운로드</span>
                    </>
                  )}
                </Button>
                <Button 
                  onClick={() => setIsAgentDialogOpen(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  새 에이전트 수동 추가
                </Button>
              </div>
            </div>



            {/* 에이전트 검색 및 관리 */}
            <Card>
              <CardHeader>
                <CardTitle>에이전트 검색 및 관리</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-sm font-medium">상위 카테고리</label>
                    <Select value={agentCategoryFilter} onValueChange={setAgentCategoryFilter}>
                      <SelectTrigger>
                        <SelectValue placeholder="전체" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">전체</SelectItem>
                        <SelectItem value="학교">학교</SelectItem>
                        <SelectItem value="교수">교수</SelectItem>
                        <SelectItem value="기능">기능</SelectItem>
                        <SelectItem value="학과">학과</SelectItem>
                        <SelectItem value="학생">학생</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium">하위 카테고리</label>
                    <Select>
                      <SelectTrigger>
                        <SelectValue placeholder="전체" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">전체</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium">세부 카테고리</label>
                    <Input placeholder="전체" disabled />
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-sm font-medium">에이전트 유형</label>
                    <Select>
                      <SelectTrigger>
                        <SelectValue placeholder="전체" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">전체</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <label className="text-sm font-medium">상태</label>
                    <Select>
                      <SelectTrigger>
                        <SelectValue placeholder="전체" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">전체</SelectItem>
                        <SelectItem value="active">활성</SelectItem>
                        <SelectItem value="inactive">비활성</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="flex items-end">
                    <Button onClick={handleAgentSearch} className="w-full">
                      필터 추가
                    </Button>
                  </div>
                </div>
                
                <div>
                  <label className="text-sm font-medium">검색어</label>
                  <div className="flex gap-2">
                    <Input 
                      placeholder="에이전트 이름 또는 설명 키워드를 입력하세요."
                      value={agentSearchTerm}
                      onChange={(e) => setAgentSearchTerm(e.target.value)}
                      className="flex-1"
                    />
                    <Button onClick={handleAgentSearch}>검색</Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 에이전트 목록 */}
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <CardTitle>에이전트 목록</CardTitle>
                  <div className="text-sm text-gray-500">
                    전체 3개 중 1-3개 표시
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 font-medium">에이전트명</th>
                        <th className="text-left py-3 px-4 font-medium">에이전트 유형</th>
                        <th className="text-left py-3 px-4 font-medium">소속</th>
                        <th className="text-left py-3 px-4 font-medium">문서 수</th>
                        <th className="text-left py-3 px-4 font-medium">사용자 수</th>
                        <th className="text-left py-3 px-4 font-medium">수정</th>
                      </tr>
                    </thead>
                    <tbody>
                      {agentIsLoading ? (
                        <tr>
                          <td colSpan={6} className="text-center py-8">
                            <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                          </td>
                        </tr>
                      ) : !agents || agents.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-8 text-gray-500">
                            에이전트가 없습니다.
                          </td>
                        </tr>
                      ) : (
                        agents.slice(0, 3).map((agent) => (
                          <tr key={agent.id} className="border-b hover:bg-gray-50">
                            <td className="py-4 px-4">
                              <div className="flex items-center space-x-3">
                                <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                                  <User className="w-5 h-5 text-gray-600" />
                                </div>
                                <div>
                                  <div className="font-medium">{agent.name}</div>
                                  <div className="text-sm text-gray-500">{agent.description?.substring(0, 30)}...</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <span className="px-2 py-1 text-xs rounded-full bg-blue-100 text-blue-800">
                                {agent.category}
                              </span>
                            </td>
                            <td className="py-4 px-4">
                              <div className="text-sm">
                                <div className="text-blue-600">{agent.category === '교수' ? '공과대학' : 'AI 응답엔진'}</div>
                                <div className="text-gray-500">{agent.category === '교수' ? '정보컴퓨터공학부' : '자연어처리부'}</div>
                                <div className="text-gray-400">{agent.category === '교수' ? '소프트웨어응용전공' : '한국과학기술원'}</div>
                              </div>
                            </td>
                            <td className="py-4 px-4 text-center">
                              <span className="text-lg font-medium">{Math.floor(Math.random() * 100)}</span>
                            </td>
                            <td className="py-4 px-4 text-center">
                              <span className="text-lg font-medium">0</span>
                            </td>
                            <td className="py-4 px-4">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditingAgent(agent);
                                  setIsAgentDialogOpen(true);
                                }}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* 에이전트 생성 모달 */}
            <Dialog open={isAgentDialogOpen} onOpenChange={setIsAgentDialogOpen}>
                <DialogContent className="max-w-4xl h-[80vh] max-h-[80vh] flex flex-col" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', zIndex: 50 }}>
                  <DialogHeader className="flex-shrink-0">
                    <DialogTitle>{t('agent.createNewAgent')}</DialogTitle>
                  </DialogHeader>
                  
                  {/* 탭 네비게이션 */}
                  <Tabs value={agentCreationTab} onValueChange={(value) => setAgentCreationTab(value as AgentCreationTab)} className="flex flex-col flex-1 overflow-hidden">
                    <TabsList className="grid w-full grid-cols-4 mb-6 flex-shrink-0">
                      <TabsTrigger value="basic" className="data-[state=active]:bg-blue-500 data-[state=active]:text-white">
                        기본정보
                      </TabsTrigger>
                      <TabsTrigger value="persona" className="data-[state=active]:bg-blue-500 data-[state=active]:text-white">
                        페르소나 변경
                      </TabsTrigger>
                      <TabsTrigger value="model" className="data-[state=active]:bg-blue-500 data-[state=active]:text-white">
                        모델 설정
                      </TabsTrigger>
                      <TabsTrigger value="upload" className="data-[state=active]:bg-blue-500 data-[state=active]:text-white">
                        파일 업로드
                      </TabsTrigger>
                    </TabsList>

                    <Form {...agentForm}>
                      <form onSubmit={agentForm.handleSubmit((data) => createAgentMutation.mutate(data))} className="flex flex-col flex-1 overflow-hidden">
                        {/* 탭 콘텐츠 영역 - 고정 높이 설정 */}
                        <div className="flex-1 overflow-y-auto min-h-0 pb-20">
                        
                        {/* 기본 정보 탭 */}
                        <TabsContent value="basic" className="space-y-6">
                          <div className="space-y-6">
                            {/* 에이전트명 */}
                            <FormField
                              control={agentForm.control}
                              name="name"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">에이전트명*</FormLabel>
                                  <FormControl>
                                    <Input 
                                      placeholder="최대 20자" 
                                      maxLength={20} 
                                      className="focus:ring-2 focus:ring-blue-500"
                                      {...field} 
                                    />
                                  </FormControl>
                                  <div className="text-xs text-gray-500">{field.value?.length || 0}/20자</div>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 에이전트 소개 */}
                            <FormField
                              control={agentForm.control}
                              name="description"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">에이전트 소개</FormLabel>
                                  <FormControl>
                                    <Textarea 
                                      placeholder="에이전트의 역할과 기능을 설명해주세요 (최대 200자)"
                                      maxLength={200}
                                      className="min-h-[80px] focus:ring-2 focus:ring-blue-500"
                                      {...field} 
                                    />
                                  </FormControl>
                                  <div className="text-xs text-gray-500">{field.value?.length || 0}/200자</div>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 에이전트 유형 */}
                            <FormField
                              control={agentForm.control}
                              name="category"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">에이전트 유형*</FormLabel>
                                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                      <SelectTrigger className="bg-green-50 border-green-300">
                                        <SelectValue placeholder="유형 선택 (필수)" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="School">학교</SelectItem>
                                      <SelectItem value="Professor">교수진</SelectItem>
                                      <SelectItem value="Function">기능</SelectItem>
                                      <SelectItem value="Department">학과</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 에이전트 소속 */}
                            <div className="space-y-4 bg-green-50 p-4 rounded-lg border border-green-200">
                              <Label className="text-sm font-medium text-gray-700">에이전트 소속</Label>
                              
                              {/* 상위 조직 */}
                              <FormField
                                control={agentForm.control}
                                name="upperCategory"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-sm text-gray-600">상위 조직*</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                      <FormControl>
                                        <SelectTrigger>
                                          <SelectValue placeholder="상위 조직 선택" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        <SelectItem value="학교">학교</SelectItem>
                                        <SelectItem value="공학대학">공학대학</SelectItem>
                                        <SelectItem value="인문대학">인문대학</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              {/* 하위조직 */}
                              <FormField
                                control={agentForm.control}
                                name="lowerCategory"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-sm text-gray-600">하위조직</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                      <FormControl>
                                        <SelectTrigger>
                                          <SelectValue placeholder="하위 조직 선택" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        <SelectItem value="컴퓨터공학과">컴퓨터공학과</SelectItem>
                                        <SelectItem value="전자공학과">전자공학과</SelectItem>
                                        <SelectItem value="기계공학과">기계공학과</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              {/* 세부조직 */}
                              <FormField
                                control={agentForm.control}
                                name="detailCategory"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-sm text-gray-600">세부조직</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                      <FormControl>
                                        <SelectTrigger>
                                          <SelectValue placeholder="세부 조직 선택" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        <SelectItem value="학부">학부</SelectItem>
                                        <SelectItem value="대학원">대학원</SelectItem>
                                        <SelectItem value="교수진">교수진</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>

                            {/* 상태 */}
                            <FormField
                              control={agentForm.control}
                              name="status"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">상태</FormLabel>
                                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                      <SelectTrigger>
                                        <SelectValue placeholder="상태 선택" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="active">활성</SelectItem>
                                      <SelectItem value="inactive">비활성</SelectItem>
                                      <SelectItem value="pending">대기</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                          </div>
                        </TabsContent>

                        {/* 페르소나 변경 탭 */}
                        <TabsContent value="persona" className="space-y-6">
                          <div className="space-y-6">
                            {/* 시스템 프롬프트 */}
                            <FormField
                              control={agentForm.control}
                              name="systemPrompt"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">시스템 프롬프트*</FormLabel>
                                  <FormControl>
                                    <Textarea 
                                      placeholder="에이전트의 역할과 성격을 정의하는 시스템 프롬프트를 입력하세요"
                                      className="min-h-[120px] focus:ring-2 focus:ring-blue-500"
                                      {...field} 
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 페르소나 설명 */}
                            <FormField
                              control={agentForm.control}
                              name="personalityDescription"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">페르소나 설명</FormLabel>
                                  <FormControl>
                                    <Textarea 
                                      placeholder="에이전트의 성격과 특징을 상세히 설명해주세요"
                                      className="min-h-[100px] focus:ring-2 focus:ring-blue-500"
                                      {...field} 
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 응답 스타일 */}
                            <FormField
                              control={agentForm.control}
                              name="responseStyle"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">응답 스타일</FormLabel>
                                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                      <SelectTrigger>
                                        <SelectValue placeholder="응답 스타일 선택" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="formal">정중한 (존댓말)</SelectItem>
                                      <SelectItem value="casual">친근한 (반말)</SelectItem>
                                      <SelectItem value="professional">전문적</SelectItem>
                                      <SelectItem value="student">학생 친화적</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 어조 */}
                            <FormField
                              control={agentForm.control}
                              name="tone"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">어조</FormLabel>
                                  <FormControl>
                                    <Input 
                                      placeholder="예: 따뜻하고 친근한, 엄격하고 정확한"
                                      className="focus:ring-2 focus:ring-blue-500"
                                      {...field} 
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 대화 스타일 옵션들 */}
                            <div className="space-y-4">
                              <Label className="text-sm font-medium text-gray-700">대화 특성</Label>
                              
                              <div className="grid grid-cols-2 gap-4">
                                <FormField
                                  control={agentForm.control}
                                  name="isHumorous"
                                  render={({ field }) => (
                                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                                      <div className="space-y-0.5">
                                        <FormLabel className="text-sm font-medium">유머러스</FormLabel>
                                        <FormDescription className="text-xs">재미있는 대화를 즐김</FormDescription>
                                      </div>
                                      <FormControl>
                                        <Switch
                                          checked={field.value}
                                          onCheckedChange={field.onChange}
                                        />
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />

                                <FormField
                                  control={agentForm.control}
                                  name="isEmpathetic"
                                  render={({ field }) => (
                                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                                      <div className="space-y-0.5">
                                        <FormLabel className="text-sm font-medium">공감적</FormLabel>
                                        <FormDescription className="text-xs">사용자의 감정을 이해함</FormDescription>
                                      </div>
                                      <FormControl>
                                        <Switch
                                          checked={field.value}
                                          onCheckedChange={field.onChange}
                                        />
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />

                                <FormField
                                  control={agentForm.control}
                                  name="isEncouraging"
                                  render={({ field }) => (
                                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                                      <div className="space-y-0.5">
                                        <FormLabel className="text-sm font-medium">격려적</FormLabel>
                                        <FormDescription className="text-xs">긍정적이고 응원함</FormDescription>
                                      </div>
                                      <FormControl>
                                        <Switch
                                          checked={field.value}
                                          onCheckedChange={field.onChange}
                                        />
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />

                                <FormField
                                  control={agentForm.control}
                                  name="isPatient"
                                  render={({ field }) => (
                                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                                      <div className="space-y-0.5">
                                        <FormLabel className="text-sm font-medium">인내심 있는</FormLabel>
                                        <FormDescription className="text-xs">차근차근 설명함</FormDescription>
                                      </div>
                                      <FormControl>
                                        <Switch
                                          checked={field.value}
                                          onCheckedChange={field.onChange}
                                        />
                                      </FormControl>
                                    </FormItem>
                                  )}
                                />
                              </div>
                            </div>
                          </div>
                        </TabsContent>

                        {/* 모델 설정 탭 */}
                        <TabsContent value="model" className="space-y-6">
                          <div className="space-y-6">
                            {/* LLM 모델 */}
                            <FormField
                              control={agentForm.control}
                              name="llmModel"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">LLM 모델*</FormLabel>
                                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                      <SelectTrigger>
                                        <SelectValue placeholder="모델 선택" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="gpt-4o">GPT-4o (최신)</SelectItem>
                                      <SelectItem value="gpt-4-turbo">GPT-4 Turbo</SelectItem>
                                      <SelectItem value="gpt-4">GPT-4</SelectItem>
                                      <SelectItem value="gpt-3.5-turbo">GPT-3.5 Turbo</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 챗봇 유형 */}
                            <FormField
                              control={agentForm.control}
                              name="chatbotType"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">챗봇 유형*</FormLabel>
                                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                      <SelectTrigger>
                                        <SelectValue placeholder="챗봇 유형 선택" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="general-llm">일반 AI (General LLM)</SelectItem>
                                      <SelectItem value="doc-fallback-llm">문서 기반 + AI 보조</SelectItem>
                                      <SelectItem value="strict-doc">문서 전용 (Strict Document)</SelectItem>
                                      <SelectItem value="llm-with-web-search">AI + 웹 검색</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 최대 입력 길이 */}
                            <FormField
                              control={agentForm.control}
                              name="maxInputLength"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">최대 입력 길이</FormLabel>
                                  <Select onValueChange={(value) => field.onChange(parseInt(value))} defaultValue={field.value?.toString()}>
                                    <FormControl>
                                      <SelectTrigger>
                                        <SelectValue placeholder="입력 길이 제한 선택" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="512">512자</SelectItem>
                                      <SelectItem value="1024">1,024자</SelectItem>
                                      <SelectItem value="2048">2,048자 (기본)</SelectItem>
                                      <SelectItem value="4096">4,096자</SelectItem>
                                      <SelectItem value="8192">8,192자</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 최대 응답 길이 */}
                            <FormField
                              control={agentForm.control}
                              name="maxResponseLength"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel className="text-sm font-medium text-gray-700">최대 응답 길이</FormLabel>
                                  <Select onValueChange={(value) => field.onChange(parseInt(value))} defaultValue={field.value?.toString()}>
                                    <FormControl>
                                      <SelectTrigger>
                                        <SelectValue placeholder="응답 길이 제한 선택" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="512">512자</SelectItem>
                                      <SelectItem value="1024">1,024자 (기본)</SelectItem>
                                      <SelectItem value="2048">2,048자</SelectItem>
                                      <SelectItem value="4096">4,096자</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            {/* 웹 검색 설정 */}
                            <div className="space-y-4 bg-blue-50 p-4 rounded-lg border border-blue-200">
                              <Label className="text-sm font-medium text-gray-700">웹 검색 설정</Label>
                              
                              {/* 웹 검색 활성화 */}
                              <FormField
                                control={agentForm.control}
                                name="webSearchEnabled"
                                render={({ field }) => (
                                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm bg-white">
                                    <div className="space-y-0.5">
                                      <FormLabel className="text-sm font-medium">웹 검색 활성화</FormLabel>
                                      <FormDescription className="text-xs">실시간 정보 검색 기능</FormDescription>
                                    </div>
                                    <FormControl>
                                      <Switch
                                        checked={field.value}
                                        onCheckedChange={field.onChange}
                                      />
                                    </FormControl>
                                  </FormItem>
                                )}
                              />

                              {/* 검색 엔진 */}
                              <FormField
                                control={agentForm.control}
                                name="searchEngine"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-sm text-gray-600">검색 엔진</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                      <FormControl>
                                        <SelectTrigger className="bg-white">
                                          <SelectValue placeholder="검색 엔진 선택" />
                                        </SelectTrigger>
                                      </FormControl>
                                      <SelectContent>
                                        <SelectItem value="bing">Bing Search</SelectItem>
                                        <SelectItem value="google">Google Search (향후 지원)</SelectItem>
                                      </SelectContent>
                                    </Select>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              {/* Bing API 키 */}
                              <FormField
                                control={agentForm.control}
                                name="bingApiKey"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel className="text-sm text-gray-600">Bing API 키</FormLabel>
                                    <FormControl>
                                      <Input
                                        type="password"
                                        placeholder="Bing Search API 키를 입력하세요"
                                        className="bg-white focus:ring-2 focus:ring-blue-500"
                                        {...field}
                                      />
                                    </FormControl>
                                    <FormDescription className="text-xs text-gray-500">
                                      웹 검색 기능 사용을 위해 필요합니다
                                    </FormDescription>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>

                          </div>
                        </TabsContent>

                        {/* 파일 업로드 탭 */}
                        <TabsContent value="upload" className="space-y-6">
                          <div className="space-y-6">
                            <div className="text-center border-2 border-dashed border-gray-300 rounded-lg p-6">
                              <div className="space-y-2">
                                <FileText className="mx-auto h-12 w-12 text-gray-400" />
                                <div className="text-lg font-medium text-gray-900">에이전트 문서 업로드</div>
                                <div className="text-sm text-gray-500">
                                  에이전트가 참조할 문서를 업로드하세요
                                </div>
                              </div>
                              
                              <div className="mt-4">
                                <label htmlFor="agent-documents" className="cursor-pointer">
                                  <span className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
                                    <Upload className="w-4 h-4 mr-2" />
                                    파일 선택
                                  </span>
                                  <input
                                    id="agent-documents"
                                    name="agent-documents"
                                    type="file"
                                    multiple
                                    accept=".pdf,.doc,.docx,.txt,.ppt,.pptx"
                                    className="sr-only"
                                    onChange={(e) => {
                                      const files = Array.from(e.target.files || []);
                                      console.log('Files selected:', files);
                                      // TODO: 파일 업로드 로직 구현
                                    }}
                                  />
                                </label>
                              </div>
                              
                              <div className="mt-2 text-xs text-gray-500">
                                지원 형식: PDF, DOC, DOCX, TXT, PPT, PPTX (최대 50MB)
                              </div>
                            </div>

                            {/* 업로드된 파일 목록 */}
                            {uploadedAgentDocuments.length > 0 && (
                              <div className="space-y-3">
                                <Label className="text-sm font-medium text-gray-700">업로드된 문서</Label>
                                <div className="space-y-2">
                                  {uploadedAgentDocuments.map((doc) => (
                                    <div key={doc.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border">
                                      <div className="flex items-center space-x-3">
                                        <FileText className="w-5 h-5 text-blue-500" />
                                        <div>
                                          <h4 className="text-sm font-medium text-gray-900">
                                            {doc.name}
                                          </h4>
                                          <div className="flex items-center space-x-4 text-xs text-gray-500 mt-1">
                                            <span>{doc.uploadDate}</span>
                                            <span>•</span>
                                            <span>{(doc.size / 1024 / 1024).toFixed(2)} MB</span>
                                          </div>
                                        </div>
                                      </div>
                                      
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                          setUploadedAgentDocuments(prev => prev.filter(d => d.id !== doc.id));
                                        }}
                                        className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                      >
                                        <X className="w-4 h-4" />
                                      </Button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                          </div>
                        </TabsContent>

                        </div>
                        
                        {/* 하단 버튼 */}
                        <div className="flex justify-between pt-4 border-t flex-shrink-0">
                          <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => setIsAgentDialogOpen(false)}
                          >
                            취소
                          </Button>
                          <Button 
                            type="submit" 
                            disabled={createAgentMutation.isPending}
                            className="bg-blue-600 hover:bg-blue-700"
                          >
                            {createAgentMutation.isPending ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                에이전트 생성 중...
                              </>
                            ) : (
                              '에이전트 생성'
                            )}
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </Tabs>
                </DialogContent>
              </Dialog>
          </TabsContent>
        </Tabs>
      </main>
    </div>
    );
  };

  export default MasterAdmin;
