import { useState, useCallback } from 'react';
import Cropper from 'react-easy-crop';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Button } from './ui/button';
import { Slider } from './ui/slider';

interface Point {
  x: number;
  y: number;
}

interface CroppedArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ImageLayoutEditorProps {
  open: boolean;
  onClose: () => void;
  imageUrl: string;
  cardWidth: number; // 카드 가로 크기 (그리드 단위)
  cardHeight: number; // 카드 세로 크기 (그리드 단위)
  initialTransform?: {
    x: number;
    y: number;
    scale: number;
    rotation?: number;
  };
  onSave: (croppedImageBlob: Blob, transform: { x: number; y: number; scale: number; rotation: number }) => void;
}

const GRID_SIZE = 70; // 70px per grid unit

export function ImageLayoutEditor({
  open,
  onClose,
  imageUrl,
  cardWidth,
  cardHeight,
  initialTransform,
  onSave,
}: ImageLayoutEditorProps) {
  const [crop, setCrop] = useState<Point>(initialTransform || { x: 0, y: 0 });
  const [zoom, setZoom] = useState(initialTransform?.scale || 1);
  const [rotation, setRotation] = useState(initialTransform?.rotation || 0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<CroppedArea | null>(null);

  const onCropComplete = useCallback((croppedArea: CroppedArea, croppedAreaPixels: CroppedArea) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  // react-easy-crop 공식 getCroppedImg 헬퍼 함수 기반 (rotation 지원)
  const createCroppedImage = async (): Promise<Blob> => {
    if (!croppedAreaPixels) {
      throw new Error('No crop area defined');
    }

    const image = new Image();
    image.crossOrigin = 'anonymous'; // CORS 이슈 방지
    image.src = imageUrl;
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    const rotRad = (rotation * Math.PI) / 180;

    // Calculate bounding box of the rotated image
    const bBoxWidth =
      Math.abs(Math.cos(rotRad) * image.width) + Math.abs(Math.sin(rotRad) * image.height);
    const bBoxHeight =
      Math.abs(Math.sin(rotRad) * image.width) + Math.abs(Math.cos(rotRad) * image.height);

    // Set canvas size to match the bounding box
    canvas.width = bBoxWidth;
    canvas.height = bBoxHeight;

    // Translate canvas context to the center
    ctx.translate(bBoxWidth / 2, bBoxHeight / 2);
    ctx.rotate(rotRad);
    ctx.translate(-image.width / 2, -image.height / 2);

    // Draw rotated image
    ctx.drawImage(image, 0, 0);

    // croppedAreaPixels is already in the rotated coordinate system
    // Extract the cropped area using getImageData
    const data = ctx.getImageData(
      croppedAreaPixels.x,
      croppedAreaPixels.y,
      croppedAreaPixels.width,
      croppedAreaPixels.height
    );

    // Set canvas width to the cropped size temporarily
    canvas.width = croppedAreaPixels.width;
    canvas.height = croppedAreaPixels.height;

    // Clear any transforms and paste the cropped image
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.putImageData(data, 0, 0);

    // Now scale to final card dimensions
    const outputWidth = cardWidth * GRID_SIZE;
    const outputHeight = cardHeight * GRID_SIZE;

    const finalCanvas = document.createElement('canvas');
    const finalCtx = finalCanvas.getContext('2d');

    if (!finalCtx) {
      throw new Error('Failed to get final canvas context');
    }

    finalCanvas.width = outputWidth;
    finalCanvas.height = outputHeight;
    finalCtx.drawImage(canvas, 0, 0, outputWidth, outputHeight);

    return new Promise((resolve, reject) => {
      finalCanvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('Failed to create blob'));
        }
      }, 'image/png');
    });
  };

  const handleSave = async () => {
    try {
      const croppedBlob = await createCroppedImage();
      const transform = {
        x: crop.x,
        y: crop.y,
        scale: zoom,
        rotation,
      };
      onSave(croppedBlob, transform);
      onClose();
    } catch (error) {
      console.error('Failed to crop image:', error);
      alert('이미지 크롭에 실패했습니다.');
    }
  };

  // 카드 크기 (픽셀)
  const cropWidth = cardWidth * GRID_SIZE;
  const cropHeight = cardHeight * GRID_SIZE;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle>이미지 레이아웃 편집</DialogTitle>
          <p className="text-sm text-muted-foreground">
            이미지를 드래그하고 확대/축소하여 카드에 맞게 배치하세요. 
            카드 크기: {cardWidth}×{cardHeight} ({cropWidth}×{cropHeight}px)
          </p>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-hidden">
          <div className="relative w-full h-96 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden">
            <Cropper
              image={imageUrl}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={cardWidth / cardHeight}
              onCropChange={setCrop}
              onCropComplete={onCropComplete}
              onZoomChange={setZoom}
              onRotationChange={setRotation}
              style={{
                containerStyle: {
                  width: '100%',
                  height: '100%',
                },
              }}
            />
          </div>

          <div className="mt-4 space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">확대/축소</label>
              <Slider
                value={[zoom]}
                onValueChange={(value) => setZoom(value[0])}
                min={1}
                max={3}
                step={0.1}
                className="w-full"
              />
              <div className="text-xs text-muted-foreground text-right">{zoom.toFixed(1)}x</div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">회전</label>
              <Slider
                value={[rotation]}
                onValueChange={(value) => setRotation(value[0])}
                min={0}
                max={360}
                step={1}
                className="w-full"
              />
              <div className="text-xs text-muted-foreground text-right">{rotation}°</div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-shrink-0">
          <Button variant="outline" onClick={onClose}>
            취소
          </Button>
          <Button onClick={handleSave}>
            완료
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
