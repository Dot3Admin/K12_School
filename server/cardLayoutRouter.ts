import express, { Request, Response } from "express";
import { storage } from "./storage";
import { z } from "zod";

export const cardLayoutRouter = express.Router();

// ==================== 폴더 API ====================

// 모든 폴더 조회
cardLayoutRouter.get("/folders", async (req: Request, res: Response) => {
  try {
    const folders = await storage.getAllCardFolders();
    res.json(folders);
  } catch (error) {
    console.error("[API] 폴더 조회 실패:", error);
    res.status(500).json({ error: "폴더 조회에 실패했습니다" });
  }
});

// 특정 폴더 조회
cardLayoutRouter.get("/folders/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const folder = await storage.getCardFolderById(id);
    
    if (!folder) {
      return res.status(404).json({ error: "폴더를 찾을 수 없습니다" });
    }
    
    res.json(folder);
  } catch (error) {
    console.error("[API] 폴더 조회 실패:", error);
    res.status(500).json({ error: "폴더 조회에 실패했습니다" });
  }
});

// 폴더 생성
cardLayoutRouter.post("/folders", async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "인증이 필요합니다" });
    }

    const { title, description, image } = req.body;
    
    const folder = await storage.createCardFolder({
      title,
      description,
      image,
      createdBy: req.user.id
    });
    
    res.json(folder);
  } catch (error) {
    console.error("[API] 폴더 생성 실패:", error);
    res.status(500).json({ error: "폴더 생성에 실패했습니다" });
  }
});

// 폴더 업데이트
cardLayoutRouter.put("/folders/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const { title, description, image } = req.body;
    
    const updated = await storage.updateCardFolder(id, {
      title,
      description,
      image
    });
    
    res.json(updated);
  } catch (error) {
    console.error("[API] 폴더 업데이트 실패:", error);
    res.status(500).json({ error: "폴더 업데이트에 실패했습니다" });
  }
});

// 폴더 삭제
cardLayoutRouter.delete("/folders/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    await storage.deleteCardFolder(id);
    res.json({ success: true });
  } catch (error) {
    console.error("[API] 폴더 삭제 실패:", error);
    res.status(500).json({ error: "폴더 삭제에 실패했습니다" });
  }
});

// ==================== 카드 API ====================

// 홈 화면 카드 조회
cardLayoutRouter.get("/cards/home", async (req: Request, res: Response) => {
  try {
    const userId = req.user?.id;
    const cards = await storage.getHomeCardItems(userId);
    res.json(cards);
  } catch (error) {
    console.error("[API] 홈 카드 조회 실패:", error);
    res.status(500).json({ error: "카드 조회에 실패했습니다" });
  }
});

// 특정 폴더 내 카드 조회
cardLayoutRouter.get("/cards/folder/:folderId", async (req: Request, res: Response) => {
  try {
    const folderId = parseInt(req.params.folderId);
    const userId = req.user?.id;
    const cards = await storage.getFolderCardItems(folderId, userId);
    res.json(cards);
  } catch (error) {
    console.error("[API] 폴더 카드 조회 실패:", error);
    res.status(500).json({ error: "카드 조회에 실패했습니다" });
  }
});

// 특정 카드 조회
cardLayoutRouter.get("/cards/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const card = await storage.getCardItemById(id);
    
    if (!card) {
      return res.status(404).json({ error: "카드를 찾을 수 없습니다" });
    }
    
    res.json(card);
  } catch (error) {
    console.error("[API] 카드 조회 실패:", error);
    res.status(500).json({ error: "카드 조회에 실패했습니다" });
  }
});

// 카드 생성
cardLayoutRouter.post("/cards", async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "인증이 필요합니다" });
    }

    const {
      type,
      title,
      description,
      image,
      color,
      chatRoomId,
      folderId,
      targetChatRoomId,
      sourceFolderId,
      targetRoute,
      gridSizeX,
      gridSizeY,
      positionX,
      positionY,
      parentFolderId
    } = req.body;
    
    const card = await storage.createCardItem({
      type,
      title,
      description,
      image,
      color,
      chatRoomId,
      folderId,
      targetChatRoomId,
      sourceFolderId,
      targetRoute,
      gridSizeX,
      gridSizeY,
      positionX,
      positionY,
      parentFolderId,
      createdBy: req.user.id
    });
    
    res.json(card);
  } catch (error) {
    console.error("[API] 카드 생성 실패:", error);
    res.status(500).json({ error: "카드 생성에 실패했습니다" });
  }
});

// 카드 업데이트
cardLayoutRouter.put("/cards/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const updateData = req.body;
    
    const updated = await storage.updateCardItem(id, updateData);
    res.json(updated);
  } catch (error) {
    console.error("[API] 카드 업데이트 실패:", error);
    res.status(500).json({ error: "카드 업데이트에 실패했습니다" });
  }
});

// 카드 업데이트 (PATCH도 지원)
cardLayoutRouter.patch("/cards/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const updateData = req.body;
    
    console.log(`[🎴 카드 업데이트 요청] ID: ${id}, 데이터:`, JSON.stringify(updateData, null, 2));
    
    const updated = await storage.updateCardItem(id, updateData);
    res.json(updated);
  } catch (error) {
    console.error("[API] 카드 업데이트 실패:", error);
    res.status(500).json({ error: "카드 업데이트에 실패했습니다" });
  }
});

// 카드 순서 일괄 업데이트 (드래그 앤 드롭용)
cardLayoutRouter.patch("/cards/positions", async (req: Request, res: Response) => {
  try {
    const { updates } = req.body;
    
    if (!Array.isArray(updates)) {
      return res.status(400).json({ error: "updates는 배열이어야 합니다" });
    }
    
    await storage.updateCardPositions(updates);
    res.json({ success: true });
  } catch (error) {
    console.error("[API] 카드 순서 업데이트 실패:", error);
    res.status(500).json({ error: "카드 순서 업데이트에 실패했습니다" });
  }
});

// 카드 삭제
cardLayoutRouter.delete("/cards/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    await storage.deleteCardItem(id);
    res.json({ success: true });
  } catch (error) {
    console.error("[API] 카드 삭제 실패:", error);
    res.status(500).json({ error: "카드 삭제에 실패했습니다" });
  }
});
