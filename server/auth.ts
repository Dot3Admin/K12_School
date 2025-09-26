import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express } from "express";
import session from "express-session";
import bcrypt from "bcrypt";
import { storage } from "./storage";
import { User as SelectUser } from "@shared/schema";
import connectPg from "connect-pg-simple";
import MemoryStore from "memorystore";

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

async function hashPassword(password: string) {
  return await bcrypt.hash(password, 10);
}

async function comparePasswords(supplied: string, stored: string) {
  return await bcrypt.compare(supplied, stored);
}

export function setupAuth(app: Express) {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  
  // Use memory store temporarily due to database connection issues
  console.log('Using memory store for sessions due to database connection issue');
  const MemStore = MemoryStore(session);
  const sessionStore = new MemStore({
    checkPeriod: 86400000, // prune expired entries every 24h
  });

  // 🛠️ 쿠키 문제 해결을 위한 최소한의 세션 설정
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "your-secret-key",
    resave: false,
    saveUninitialized: true, // 🔧 true로 변경하여 빈 세션도 저장
    store: sessionStore,
    cookie: {
      httpOnly: false, // 🔧 디버깅을 위해 임시로 false
      secure: false,   // 🔧 개발 환경이므로 false
      maxAge: sessionTtl,
    },
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(async (username, password, done) => {
      try {
        const user = await storage.getUserByUsername(username);
        if (!user || !user.password || !(await comparePasswords(password, user.password))) {
          return done(null, false);
        }
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }),
  );

  passport.serializeUser((user, done) => {
    console.log(`[🔑 SERIALIZE] 사용자 직렬화: ${user.id}`);
    done(null, user.id);
  });
  
  passport.deserializeUser(async (id: string, done) => {
    console.log(`[🔍 DESERIALIZE] 사용자 역직렬화 시도: ${id}`);
    console.log(`[🔍 DESERIALIZE] typeof id: ${typeof id}`);
    try {
      const user = await storage.getUser(id);
      if (user) {
        console.log(`[✅ DESERIALIZE] 사용자 찾음: ${user.username}`);
        return done(null, user);
      } else {
        console.log(`[❌ DESERIALIZE] 사용자 없음: ${id}`);
        return done(null, false);
      }
    } catch (error) {
      console.error(`[💥 DESERIALIZE] 오류:`, error);
      return done(error);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      const { username, password, firstName, lastName, email, userType } = req.body;
      
      const existingUser = await storage.getUserByUsername(username);
      if (existingUser) {
        return res.status(400).json({ message: "사용자가 이미 존재합니다" });
      }

      const hashedPassword = await hashPassword(password);
      const user = await storage.createUser({
        id: username, // 학번/교번을 ID로 사용
        username,
        password: hashedPassword,
        firstName,
        lastName,
        email,
        userType: userType || "student",
      });

      req.login(user, (err) => {
        if (err) return next(err);
        res.status(201).json({ 
          id: user.id,
          username: user.username,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          userType: user.userType,
          role: user.role
        });
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "회원가입 중 오류가 발생했습니다" });
    }
  });

  app.post("/api/login", passport.authenticate("local"), (req, res) => {
    console.log(`[🔐 LOGIN DEBUG] 로그인 성공 후 처리 시작`);
    const user = req.user as SelectUser;
    
    console.log(`[🔐 LOGIN DEBUG] req.isAuthenticated(): ${req.isAuthenticated()}`);
    console.log(`[🔐 LOGIN DEBUG] req.user:`, user ? { id: user.id, username: user.username } : 'undefined');
    console.log(`[🔐 LOGIN DEBUG] req.sessionID:`, req.sessionID);
    console.log(`[🔐 LOGIN DEBUG] req.session:`, req.session ? 'exists' : 'undefined');
    
    // 🍪 응답 헤더에 쿠키가 설정되는지 확인
    res.on('finish', () => {
      console.log(`[🍪 COOKIE DEBUG] 응답 헤더 Set-Cookie:`, res.getHeaders()['set-cookie']);
      console.log(`[🍪 COOKIE DEBUG] 모든 응답 헤더:`, Object.keys(res.getHeaders()));
    });
    
    res.status(200).json({
      id: user.id,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      userType: user.userType,
      role: user.role
    });
    
    console.log(`[✅ LOGIN DEBUG] 로그인 응답 전송 완료`);
  });

  app.post("/api/logout", (req, res, next) => {
    console.log('📤 로그아웃 요청 처리 시작');
    
    req.logout((err) => {
      if (err) {
        console.error('Passport 로그아웃 실패:', err);
        return next(err);
      }
      
      req.session.destroy((err) => {
        if (err) {
          console.error('세션 삭제 실패:', err);
          // 세션 삭제 실패해도 쿠키는 클리어하고 성공 응답
        }
        
        // 세션 쿠키 완전 삭제
        res.clearCookie('connect.sid', {
          path: '/',
          httpOnly: true,
          secure: false, // 개발 환경
          sameSite: 'lax'
        });
        
        console.log('✅ 로그아웃 완료 - 세션 및 쿠키 정리됨');
        res.json({ success: true, message: 'Logout successful' });
      });
    });
  });

  // 🧪 세션 테스트 엔드포인트
  app.get("/api/session-test", (req, res) => {
    console.log(`[🧪 SESSION TEST] 요청 시작`);
    console.log(`[🧪 SESSION TEST] req.sessionID: ${req.sessionID}`);
    console.log(`[🧪 SESSION TEST] req.session:`, req.session ? 'exists' : 'undefined');
    console.log(`[🧪 SESSION TEST] req.headers.cookie:`, req.headers.cookie);
    
    // 세션에 테스트 데이터 저장 
    const session = req.session as any;
    if (!session.testData) {
      session.testData = { timestamp: Date.now(), visitCount: 1 };
      console.log(`[🧪 SESSION TEST] 새 세션 데이터 생성`);
    } else {
      session.testData.visitCount++;
      console.log(`[🧪 SESSION TEST] 기존 세션 데이터 업데이트: 방문 ${session.testData.visitCount}회`);
    }
    
    res.json({
      sessionID: req.sessionID,
      testData: session.testData,
      headers: req.headers.cookie
    });
  });

  app.get("/api/user", async (req, res) => {
    console.log(`[🔍 USER API DEBUG] GET /api/user 요청 시작`);
    console.log(`[🔍 USER API DEBUG] req.isAuthenticated(): ${req.isAuthenticated()}`);
    console.log(`[🔍 USER API DEBUG] req.user:`, req.user ? { id: req.user.id, username: req.user.username } : 'undefined');
    console.log(`[🔍 USER API DEBUG] req.sessionID:`, req.sessionID);
    console.log(`[🔍 USER API DEBUG] req.session:`, req.session ? 'exists' : 'undefined');
    console.log(`[🔍 USER API DEBUG] req.headers.cookie:`, req.headers.cookie);
    
    if (!req.isAuthenticated()) {
      console.log(`[🚫 USER API DEBUG] 인증 실패 - 401 반환`);
      return res.sendStatus(401);
    }
    
    console.log(`[✅ USER API DEBUG] 인증 성공 - 사용자 정보 반환`);
    const userId = (req.user as SelectUser).id;
    try {
      // Get fresh user data from storage
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Update user profile
  app.patch("/api/user/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const userId = (req.user as SelectUser).id;
      const { name, email, position, userMemo } = req.body;

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Update user profile
      const updatedUser = await storage.updateUser(userId, {
        name,
        email,
        position,
        userMemo,
      });

      res.json({ success: true, user: updatedUser });
    } catch (error) {
      console.error("Error updating user profile:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  // Change user password
  app.patch("/api/user/password", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const userId = (req.user as SelectUser).id;
      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        return res.status(400).json({ message: "Current password and new password are required" });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ message: "New password must be at least 6 characters long" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Verify current password
      const isCurrentPasswordValid = await comparePasswords(currentPassword, user.password);
      
      if (!isCurrentPasswordValid) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      // Hash new password
      const hashedNewPassword = await hashPassword(newPassword);

      // Update password
      await storage.updateUser(userId, {
        password: hashedNewPassword,
      });

      res.json({ success: true, message: "Password updated successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      res.status(500).json({ message: "Failed to change password" });
    }
  });
}

export const isAuthenticated = (req: any, res: any, next: any) => {
  console.log(`[AUTH DEBUG] isAuthenticated called for ${req.method} ${req.path}`);
  console.log(`[AUTH DEBUG] req.isAuthenticated(): ${req.isAuthenticated()}`);
  console.log(`[AUTH DEBUG] req.user:`, req.user ? { id: req.user.id, username: req.user.username } : 'undefined');
  
  if (req.isAuthenticated()) {
    console.log(`[AUTH DEBUG] Authentication successful, proceeding...`);
    return next();
  }
  console.log(`[AUTH DEBUG] Authentication failed, returning 401`);
  res.status(401).json({ message: "Unauthorized" });
};