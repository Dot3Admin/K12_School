import express, { Request, Response } from "express";
import { storage } from "./storage";
import { z } from "zod";
import multer from "multer";
import path from "path";
import fs from "fs";

// 아이콘 업로드 디렉토리 설정
const iconUploadDir = path.join(process.cwd(), 'uploads', 'icons');
if (!fs.existsSync(iconUploadDir)) {
  fs.mkdirSync(iconUploadDir, { recursive: true });
}

// 아이콘 업로드 multer 설정
const iconUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, iconUploadDir);
    },
    filename: (req, file, cb) => {
      const uniqueName = `icon-${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
      cb(null, uniqueName);
    }
  }),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB 제한
  },
  fileFilter: (req, file, cb) => {
    // PNG만 허용
    if (file.mimetype === 'image/png') {
      cb(null, true);
    } else {
      cb(new Error('PNG 파일만 업로드 가능합니다.') as any, false);
    }
  }
});

// 배경 이미지 업로드 디렉토리 설정
const imageUploadDir = path.join(process.cwd(), 'uploads', 'card-images');
if (!fs.existsSync(imageUploadDir)) {
  fs.mkdirSync(imageUploadDir, { recursive: true });
}

// 배경 이미지 업로드 multer 설정
const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, imageUploadDir);
    },
    filename: (req, file, cb) => {
      const uniqueName = `card-bg-${Date.now()}-${Math.round(Math.random() * 1E9)}${path.extname(file.originalname)}`;
      cb(null, uniqueName);
    }
  }),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB 제한
  },
  fileFilter: (req, file, cb) => {
    // GIF, JPG, JPEG, PNG 허용
    const allowedTypes = ['image/gif', 'image/jpeg', 'image/jpg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('GIF, JPG, JPEG, PNG 파일만 업로드 가능합니다.') as any, false);
    }
  }
});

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

// 아이콘 업로드
cardLayoutRouter.post("/upload-icon", iconUpload.single('file'), async (req: Request, res: Response) => {
  try {
    // 인증 확인
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      return res.status(401).json({ error: "인증이 필요합니다" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "파일이 업로드되지 않았습니다" });
    }

    const iconUrl = `/uploads/icons/${req.file.filename}`;
    
    console.log("[아이콘 업로드] 성공:", {
      userId: req.user?.id,
      filename: req.file.filename,
      url: iconUrl,
      size: req.file.size
    });

    res.json({
      success: true,
      url: iconUrl,
      filename: req.file.filename
    });
  } catch (error) {
    console.error("[API] 아이콘 업로드 실패:", error);
    res.status(500).json({ error: "아이콘 업로드에 실패했습니다" });
  }
});

// 배경 이미지 업로드
cardLayoutRouter.post("/upload-image", imageUpload.single('file'), async (req: Request, res: Response) => {
  try {
    // 인증 확인
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      return res.status(401).json({ error: "인증이 필요합니다" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "파일이 업로드되지 않았습니다" });
    }

    const imageUrl = `/uploads/card-images/${req.file.filename}`;
    
    console.log("[배경 이미지 업로드] 성공:", {
      userId: req.user?.id,
      filename: req.file.filename,
      url: imageUrl,
      size: req.file.size,
      type: req.file.mimetype
    });

    res.json({
      success: true,
      url: imageUrl,
      filename: req.file.filename
    });
  } catch (error) {
    console.error("[API] 배경 이미지 업로드 실패:", error);
    res.status(500).json({ error: "배경 이미지 업로드에 실패했습니다" });
  }
});

// 크롭된 이미지 업로드 (클라이언트 Canvas에서 생성된 Blob)
cardLayoutRouter.post("/crop-image", imageUpload.single('file'), async (req: Request, res: Response) => {
  try {
    // 인증 확인
    if (!req.isAuthenticated || !req.isAuthenticated()) {
      return res.status(401).json({ error: "인증이 필요합니다" });
    }

    if (!req.file) {
      return res.status(400).json({ error: "파일이 업로드되지 않았습니다" });
    }

    const croppedImageUrl = `/uploads/card-images/${req.file.filename}`;
    
    console.log("[크롭된 이미지 업로드] 성공:", {
      userId: req.user?.id,
      filename: req.file.filename,
      url: croppedImageUrl,
      size: req.file.size,
      type: req.file.mimetype
    });

    res.json({
      success: true,
      url: croppedImageUrl,
      filename: req.file.filename
    });
  } catch (error) {
    console.error("[API] 크롭된 이미지 업로드 실패:", error);
    res.status(500).json({ error: "크롭된 이미지 업로드에 실패했습니다" });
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

// ==================== NEW 뱃지 관련 API ====================

// 카드 조회 기록 (NEW 뱃지 제거용)
cardLayoutRouter.post("/cards/:id/view", async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "인증이 필요합니다" });
    }

    const cardId = parseInt(req.params.id);
    const view = await storage.markCardAsViewed(req.user.id, cardId);
    res.json({ success: true, view });
  } catch (error) {
    console.error("[API] 카드 조회 기록 실패:", error);
    res.status(500).json({ error: "카드 조회 기록에 실패했습니다" });
  }
});

// 사용자의 카드 조회 기록 조회 (NEW 뱃지 표시용)
cardLayoutRouter.get("/card-views", async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: "인증이 필요합니다" });
    }

    const views = await storage.getUserCardViews(req.user.id);
    res.json(views);
  } catch (error) {
    console.error("[API] 카드 조회 기록 조회 실패:", error);
    res.status(500).json({ error: "카드 조회 기록 조회에 실패했습니다" });
  }
});
