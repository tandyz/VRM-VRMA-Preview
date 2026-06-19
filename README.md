# VRM / VRMA Preview

로컬에서 VRM 아바타와 VRMA 모션을 확인하는 작은 웹앱입니다.

## 실행

`start-preview.bat`을 더블클릭하면 서버가 실행되고 브라우저가 열립니다.

또는 터미널에서 직접 실행할 수 있습니다.

```powershell
npm start
```

브라우저에서 `http://localhost:5173`을 엽니다.

## 사용

1. `Load VRM`으로 `.vrm` 모델을 불러옵니다.
2. `Load VRMA`로 `.vrma` 모션을 불러오면 바로 재생됩니다.
3. Mixamo `.fbx` 모션은 `Load FBX`로 불러오면 현재 VRM에 리타게팅해서 미리 재생합니다.
4. FBX 리타게팅 결과는 `Export VRMA`로 `.vrma` 파일로 다운로드할 수 있습니다.
5. `Play`, `Pause`, `Fit`, `Reset Pose`, 속도, 조명, 반복 재생을 조절할 수 있습니다.

라이브러리는 브라우저에서 CDN으로 불러옵니다. 인터넷 연결이 없는 환경에서 쓰려면 패키지 번들 방식으로 바꾸는 작업이 필요합니다.
