
export const WORLD_CONFIG = {
    width: 1200,          // 횡스크롤 맵 전체 너비
    groundY: 180,         // 바닥 높이 기준점
    tickRate: 1000,       // 1초마다 게임 시간/욕구 갱신
    talkDistance: 45,     // 대화가 발생할 수 있는 거리
    talkCooldown: 15      // 같은 캐릭터와 다시 대화하기까지의 쿨타임(초)
};

// 성격 데이터 (궁합 및 대화 성향에 직접 영향)
export const PERSONALITIES = {
    CYNICAL: {
        id: 'CYNICAL',
        name: '냉소적',
        desc: '타인에게 쉽게 마음을 열지 않고 경계심이 강함',
        socialDecay: 0.2,     // 사교 욕구가 천천히 줄어듦 (혼자 있어도 괜찮음)
        openness: 0.3,        // 호감도 상승폭이 매우 낮음
        compatible: ['CALM'], // 그나마 잘 맞는 성격
        clash: ['HYPER']      // 상극인 성격
    },
    HYPER: {
        id: 'HYPER',
        name: '과잉활발',
        desc: '가만히 있질 못하고 누구에게나 말을 걸지만 눈치가 없음',
        socialDecay: 0.8,     // 사교 욕구가 빨리 줄어듦
        openness: 0.9,
        compatible: ['KIND'],
        clash: ['CYNICAL', 'SENSITIVE']
    },
    SENSITIVE: {
        id: 'SENSITIVE',
        name: '예민함',
        desc: '스트레스에 취약하고 사소한 말에도 쉽게 상처받음',
        socialDecay: 0.4,
        openness: 0.4,
        compatible: ['KIND', 'CALM'],
        clash: ['HYPER']
    },
    CALM: {
        id: 'CALM',
        name: '차분함',
        desc: '감정 기복이 적고 선을 넘지 않아 누구와도 무난함',
        socialDecay: 0.3,
        openness: 0.6,
        compatible: ['CYNICAL', 'SENSITIVE', 'KIND'],
        clash: []
    },
    KIND: {
        id: 'KIND',
        name: '다정함',
        desc: '배려심이 깊지만 거절을 못 해 스트레스를 쌓아둠',
        socialDecay: 0.6,
        openness: 0.8,
        compatible: ['HYPER', 'SENSITIVE', 'CALM'],
        clash: []
    }
};

// 단방향 관계 단계 (수치만으로는 한계가 있고 특정 계기가 필요함)
export const RELATION_TIERS = [
    { min: -100, max: -50, label: '혐오/적대' },
    { min: -49,  max: -15, label: '껄끄러움' },
    { min: -14,  max: 14,  label: '서먹한 사이' },
    { min: 15,   max: 45,  label: '안면 튼 사이' },
    { min: 46,   max: 79,  label: '신뢰하는 친구' },
    { min: 80,   max: 100, label: '각별한 사이' }
];
