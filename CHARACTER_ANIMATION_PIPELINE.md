# Character and Animation Pipeline

이 문서는 브라우저 익스텐션에 탑재할 VRM 캐릭터와 VRMA 애니메이션을 제작, 검수, 배포하기 위한 기준입니다.

## 1. 목표

- 초기 버전은 VRoid Studio 기반 애니풍 캐릭터 1명에 집중한다.
- 이후 여러 캐릭터와 외주 제작으로 확장할 수 있도록 파일 규칙, 검수 기준, manifest 구조를 처음부터 유지한다.
- 캐릭터는 Chrome Side Panel 안에서 크게 표시한다.
- 기본 인터랙션은 최소화하고, 핵심은 MOBA/LoL 계열 라이브 경기 데이터에 대한 실시간 반응이다.

## 2. 캐릭터 제작 흐름

1. VRoid Studio에서 기본 캐릭터를 제작한다.
2. 필요하면 Blender 등에서 복장, 소품을 제작한다.
3. 복장/소품을 VRoid Studio에 적용한다.
4. VRoid Studio에서 최종 VRM을 export한다.
5. 프리뷰 앱에서 VRM 로드 상태와 카메라 구도를 확인한다.

기본 스타일은 VRoid 기본 애니풍으로 한다. 모델은 전신 VRM으로 만들되, 익스텐션에서는 상반신 중심 표시와 전신 표시를 카메라 프리셋으로 전환할 수 있게 설계한다.

## 3. 애니메이션 제작 흐름

1. Blender에서 애니메이션을 제작한다.
2. 외부 모션을 사용할 경우 Blender로 가져와 리타겟하고 수정한다.
3. 작업 편의를 위해 IK 리그를 적극 사용한다.
4. export 전 IK 결과를 실제 휴머노이드/디폼 본에 전체 bake한다.
5. IK 컨트롤 본, 헬퍼 본, 작업용 본은 export 대상에서 제외한다.
6. VRMA로 export한다.
7. 프리뷰 앱에서 VRM과 VRMA 조합을 검수한다.

중요 규칙:

- IK 본에만 키가 남아 있으면 안 된다.
- 최종 VRMA는 VRM Humanoid 본 기준으로 재생되어야 한다.
- 손가락 애니메이션은 인사, 가리키기, 감정 표현용 포즈 수준까지 제작한다.
- 타이핑 같은 세부 손동작은 초기 범위에서 제외한다.

## 4. 초기 애니메이션 세트

초기 필수 VRMA 세트:

```text
idle
wave
happy
surprised
disappointed
focus
sleep
```

권장 길이:

```text
idle: 5~10초 루프
wave: 2~3초 단발
happy: 2~4초 단발 또는 짧은 루프
surprised: 1~2초 단발
disappointed: 2~4초 단발
focus: 3~6초 루프 또는 유지 상태
sleep: 5~10초 루프
```

눈깜빡임과 시선 움직임은 기본적으로 익스텐션 코드에서 자동 제어한다. 특수 장면에서만 VRMA 안에 포함할 수 있다.

## 5. 표정 처리 기준

기본 원칙:

- 몸 동작은 VRMA로 제어한다.
- 표정은 익스텐션 코드에서 VRM expression을 별도로 제어한다.

예외:

- 특정 동작과 표정이 항상 함께 가야 하는 경우 VRMA 안에 expression 키를 포함할 수 있다.
- 예: `happy`, `surprised`, `sleep` 같은 감정 동작.

권장 방식:

```text
기본 idle + 코드 표정 제어
happy.vrma + 코드 happy expression
surprised.vrma + 코드 surprised expression
특수 연출이 필요한 경우에만 VRMA expression 포함
```

## 6. 리소스 배포 구조

실서비스에서는 캐릭터와 애니메이션을 외부 서버에서 로드하는 구조를 기본으로 한다.

- VRM 캐릭터: 외부 서버 로드
- VRMA 애니메이션: 외부 서버 로드 우선
- 안정화된 공통 애니메이션은 추후 익스텐션 내장 가능
- 리소스 목록은 asset manifest로 관리한다.

권장 manifest 예시:

```json
{
  "characters": [
    {
      "id": "main_assistant",
      "version": "1.0.0",
      "url": "https://cdn.example.com/characters/main_assistant.vrm",
      "sha256": "..."
    }
  ],
  "animations": [
    {
      "id": "idle",
      "version": "1.0.0",
      "url": "https://cdn.example.com/animations/idle.vrma",
      "sha256": "...",
      "loop": true
    },
    {
      "id": "wave",
      "version": "1.0.0",
      "url": "https://cdn.example.com/animations/wave.vrma",
      "sha256": "...",
      "loop": false
    }
  ]
}
```

파일명은 사람이 읽기 쉽게 유지하고, 버전과 무결성은 manifest에서 관리한다.

```text
main_assistant.vrm
idle.vrma
wave.vrma
happy.vrma
surprised.vrma
disappointed.vrma
focus.vrma
sleep.vrma
```

CDN 캐시 무효화가 필요하면 URL에 version query를 붙일 수 있다.

```text
idle.vrma?v=1.0.0
```

## 7. 용량 기준

초기 권장 목표:

```text
VRM 캐릭터: 30MB 이하
VRMA 애니메이션: 각 3MB 이하
```

용량 초과 시 우선 확인할 항목:

- 텍스처 크기
- 불필요한 메쉬
- 과도한 본/헬퍼 노드
- 너무 촘촘하게 bake된 키프레임
- 사용하지 않는 shape key 또는 material

## 8. 프리뷰 검수 기준

필수 통과 기준:

1. VRM이 정상 로드된다.
2. VRMA가 정상 재생된다.
3. T-pose나 비정상 포즈로 튀지 않는다.
4. 루프 애니메이션이 자연스럽게 이어진다.
5. 상반신 카메라와 전신 카메라에서 모두 보기 좋다.

2차 품질 기준:

1. 발 미끄러짐이 심하지 않다.
2. 표정과 눈깜빡임이 충돌하지 않는다.
3. 손가락 포즈가 어색하지 않다.
4. 파일 용량 기준을 통과한다.
5. 이벤트 반응 강도가 Side Panel 크기에 적합하다.

## 9. 익스텐션 표시 기준

초기 익스텐션 UI는 Chrome Side Panel 중심으로 한다.

- 캐릭터를 Side Panel 안에서 크게 표시한다.
- 초기 사용자 조작은 거의 두지 않는다.
- 캐릭터 클릭 시 `wave` 또는 `happy` 반응 정도만 제공한다.
- 상반신/전신 전환은 내부 카메라 프리셋으로 준비하되, 초기 UI에 노출하지 않아도 된다.

권장 표시 모드:

```text
upper_body: 기본 표시 모드
full_body: 확인 또는 특수 상태용 모드
```

## 10. 라이브 이벤트 반응 설계

1차 대상은 MOBA/LoL 계열 게임 경기 라이브 데이터다.

반응 모드는 두 가지를 지원한다.

```text
favorite_team: 사용자가 응원하는 팀 기준
neutral_commentator: 경기 전체 중립 해설자 기준
```

초기 필수 이벤트:

```text
our_team_kill
our_team_death
large_momentum_change
```

초기 이벤트 매핑:

```text
our_team_kill -> happy
our_team_death -> disappointed
large_momentum_change -> surprised 또는 focus
no_event_for_long_time -> sleep
default -> idle
character_click -> wave 또는 happy
```

2차 확장 후보:

```text
teamfight_start
teamfight_end
objective_taken
tower_destroyed
match_start
match_end
victory
defeat
```

## 11. 애니메이션 전환 규칙

전환 방식:

- 일반 이벤트는 0.2~0.4초 정도 블렌딩한다.
- 큰 흐름 변화나 역전 같은 중요 이벤트는 즉시 또는 매우 짧게 전환한다.
- 반응 애니메이션이 끝나면 `idle` 또는 `focus`로 복귀한다.

이벤트 충돌 처리:

- 중요도 기반으로 현재 애니메이션을 덮어쓸 수 있다.
- 짧은 시간에 같은 이벤트가 반복되면 1~2초 쿨다운을 둔다.
- 중요 이벤트는 쿨다운 중에도 덮어쓸 수 있다.
- 낮은 중요도 이벤트는 현재 반응이 끝난 뒤 무시하거나 idle 복귀로 처리한다.

우선순위 예시:

```text
large_momentum_change: 100
our_team_death: 70
our_team_kill: 70
character_click: 40
sleep: 10
idle: 0
```

## 12. 외주 납품 규칙

외주 제작자에게 전달할 기본 요구사항:

1. VRM은 표준 Humanoid 매핑을 유지한다.
2. VRMA는 지정된 캐릭터 VRM에서 정상 재생되어야 한다.
3. IK 작업은 허용하지만 최종 export 전 모든 키를 휴머노이드/디폼 본에 bake한다.
4. IK 컨트롤 본과 작업용 헬퍼 본은 export에서 제외한다.
5. 지정된 파일명을 따른다.
6. 지정된 애니메이션 길이와 loop 여부를 따른다.
7. 프리뷰 앱에서 필수 검수 기준을 통과해야 한다.
8. 납품 시 원본 작업 파일과 export 파일을 함께 전달한다.

납품 패키지 예시:

```text
main_assistant/
  source/
    character.vroid
    costume.blend
    animations.blend
  export/
    main_assistant.vrm
    idle.vrma
    wave.vrma
    happy.vrma
    surprised.vrma
    disappointed.vrma
    focus.vrma
    sleep.vrma
  notes/
    changelog.md
    preview-checklist.md
```

## 13. 릴리즈 전 체크리스트

캐릭터:

```text
[ ] VRoid Studio 원본 파일 보관
[ ] 최종 VRM export 완료
[ ] VRM 30MB 이하
[ ] 상반신 카메라에서 보기 좋음
[ ] 전신 카메라에서 보기 좋음
```

애니메이션:

```text
[ ] idle.vrma
[ ] wave.vrma
[ ] happy.vrma
[ ] surprised.vrma
[ ] disappointed.vrma
[ ] focus.vrma
[ ] sleep.vrma
[ ] 각 VRMA 3MB 이하
[ ] loop 애니메이션 자연스러움
[ ] T-pose 튐 없음
```

익스텐션 연동:

```text
[ ] manifest에서 VRM URL 로드 가능
[ ] manifest에서 VRMA URL 로드 가능
[ ] sha256 또는 version 검증 가능
[ ] 기본 idle 재생
[ ] 클릭 시 wave 또는 happy 재생
[ ] kill 이벤트가 happy로 매핑됨
[ ] death 이벤트가 disappointed로 매핑됨
[ ] 큰 흐름 변화가 surprised 또는 focus로 매핑됨
[ ] 이벤트 쿨다운 동작
[ ] 중요 이벤트 덮어쓰기 동작
```

