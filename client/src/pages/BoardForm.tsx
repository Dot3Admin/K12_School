import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "../hooks/useAuth";

interface CreatedBoard {
  id: number;
  title: string;
  description: string;
}

export default function BoardForm() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const [form, setForm] = useState({
    title: "",
    description: "",
  });
  
  const [createdBoard, setCreatedBoard] = useState<CreatedBoard | null>(null);

  const isAdmin = user?.role === "master_admin" || user?.role === "operation_admin" || user?.role === "agent_admin";

  const createBoardMutation = useMutation({
    mutationFn: async (data: { title: string; description: string }) => {
      const res = await fetch("/api/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      
      if (!res.ok) {
        const error = await res.text();
        throw new Error(error || "게시판 생성에 실패했습니다");
      }
      
      return res.json();
    },
    onSuccess: (data: CreatedBoard) => {
      queryClient.invalidateQueries({ queryKey: ["/api/boards"] });
      setCreatedBoard(data);
    },
    onError: (error: Error) => {
      alert(error.message);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!form.title.trim()) {
      alert("게시판 제목을 입력해주세요");
      return;
    }
    
    createBoardMutation.mutate(form);
  };
  
  const handleCreateCard = () => {
    setLocation(`/card-layout-editor?createBoardCard=true&boardId=${createdBoard?.id}&boardTitle=${encodeURIComponent(createdBoard?.title || "")}`);
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            접근 권한이 없습니다
          </h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            게시판 생성은 운영자만 가능합니다.
          </p>
          <Button onClick={() => setLocation("/boards")}>
            게시판 목록으로 돌아가기
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/boards")}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            뒤로
          </Button>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">
            새 게시판 만들기
          </h1>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="title">게시판 제목</Label>
              <Input
                id="title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="게시판 제목을 입력하세요"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">설명</Label>
              <Textarea
                id="description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="게시판에 대한 설명을 입력하세요 (선택사항)"
                rows={4}
              />
            </div>

            {!createdBoard ? (
              <div className="flex gap-3 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLocation("/boards")}
                >
                  취소
                </Button>
                <Button
                  type="submit"
                  disabled={createBoardMutation.isPending}
                >
                  {createBoardMutation.isPending ? "생성 중..." : "게시판 만들기"}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                  <p className="text-green-800 dark:text-green-200 font-medium">
                    ✓ 게시판 "{createdBoard.title}"이(가) 성공적으로 생성되었습니다!
                  </p>
                </div>
                <div className="flex gap-3 justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setLocation("/boards")}
                  >
                    취소
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleCreateCard}
                  >
                    새 카드로 만들기
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setLocation(`/boards/${createdBoard.id}`)}
                  >
                    게시판 보기
                  </Button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
