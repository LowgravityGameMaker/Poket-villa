
import { PERSONALITIES, RELATION_TIERS } from './config.js';
import { DIALOGUES } from './dialogue.js';

export class RelationManager {
    constructor() {
        // key: "charA_id->charB_id", value: { score: number, thought: string }
        this.relations = new Map();
    }

    _key(idA, idB) {
        return `${idA}->${idB}`;
    }

    initPair(charA, charB) {
        const key = this._key(charA.id, charB.id);
        if (!this.relations.has(key)) {
            // 초기 호감도는 성격 상성에 따라 약간 다르게 시작 (-5 ~ +5)
            const pA = PERSONALITIES[charA.personality];
            let initialScore = 0;
            if (pA.compatible.includes(charB.personality)) initialScore = 4;
            if (pA.clash.includes(charB.personality)) initialScore = -4;

            this.relations.set(key, {
                score: initialScore,
                thought: "아직 잘 모르는 입주민이다."
            });
        }
    }

    getRelation(idA, idB) {
        return this.relations.get(this._key(idA, idB)) || { score: 0, thought: "관심 없음" };
    }

    getTierLabel(score) {
        const tier = RELATION_TIERS.find(t => score >= t.min && score <= t.max);
        return tier ? tier.label : '서먹한 사이';
    }

    // 두 캐릭터가 마주쳤을 때 개연성 있는 대화 생성 및 호감도 반영
    interact(speaker, listener) {
        this.initPair(speaker, listener);
        this.initPair(listener, speaker);

        const relAtoB = this.getRelation(speaker.id, listener.id);
        const relBtoA = this.getRelation(listener.id, speaker.id);
        const pSpeaker = PERSONALITIES[speaker.personality];
        const pListener = PERSONALITIES[listener.personality];

        // 1. 대화 카테고리 결정 (욕구 불만 -> 적대 -> 친밀 -> 서먹 순)
        let pool = [];
        const isStressed = speaker.needs.hunger < 25 || speaker.needs.energy < 25 || speaker.needs.stress < 25;

        if (isStressed) {
            pool = DIALOGUES.stressed.DEFAULT;
        } else if (relAtoB.score <= -15 || relBtoA.score <= -15) {
            pool = DIALOGUES.hostile.DEFAULT;
        } else if (relAtoB.score >= 15 && relBtoA.score >= 15) {
            pool = DIALOGUES.friendly[speaker.personality] || DIALOGUES.stranger[speaker.personality];
        } else {
            pool = DIALOGUES.stranger[speaker.personality];
        }

        const chosen = pool[Math.floor(Math.random() * pool.length)];

        // 2. 현실적인 호감도 변화 계산 (쉽게 오르지 않음!)
        let deltaA = chosen.delta;
        let deltaB = chosen.delta;

        // 성격 상성이 맞지 않으면 호감도 상승폭 반감, 하락폭 증가
        if (pListener.clash.includes(speaker.personality)) {
            deltaB = deltaB > 0 ? Math.floor(deltaB * 0.3) : deltaB - 2;
        } else if (pListener.compatible.includes(speaker.personality)) {
            deltaB = deltaB > 0 ? deltaB + 1 : deltaB;
        }

        // 듣는 사람의 개방성(openness) 적용
        if (deltaB > 0) {
            deltaB = Math.max(1, Math.round(deltaB * pListener.openness));
        }

        // 점수 갱신 (-100 ~ 100 제한)
        relAtoB.score = Math.max(-100, Math.min(100, relAtoB.score + deltaA));
        relBtoA.score = Math.max(-100, Math.min(100, relBtoA.score + deltaB));

        // 속마음 업데이트
        relAtoB.thought = this._generateThought(relAtoB.score, deltaA);
        relBtoA.thought = this._generateThought(relBtoA.score, deltaB);

        return {
            speakerText: chosen.text,
            listenerText: chosen.react,
            deltaA,
            deltaB
        };
    }

    _generateThought(score, lastDelta) {
        if (lastDelta <= -3) return "방금 대화는 진짜 기분 나빴어.";
        if (score >= 50) return "이 빌라에서 가장 믿을 수 있는 사람이야.";
        if (score >= 15) return "대화가 꽤 잘 통하는 편인 것 같아.";
        if (score <= -30) return "마주치는 것조차 스트레스야.";
        if (score <= -15) return "나랑은 영 안 맞는 타입이야.";
        return "그냥 같은 층에 사는 사람 중 하나.";
    }
}
