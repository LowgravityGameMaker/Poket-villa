import { PERSONALITIES, RELATION_STATUS } from './config.js?v=4';
import { DIALOGUES } from './dialogue.js?v=4';

export class RelationManager {
    constructor() {
        // key: "idA->idB", value: { score: number, status: string, thought: string }
        this.relations = new Map();
    }

    _key(idA, idB) {
        return `${idA}->${idB}`;
    }

    initPair(charA, charB) {
        const key = this._key(charA.id, charB.id);
        if (!this.relations.has(key)) {
            const pA = PERSONALITIES[charA.personality];
            let initialScore = 0;
            if (pA.compatible.includes(charB.personality)) initialScore = 5;
            if (pA.clash.includes(charB.personality)) initialScore = -5;

            this.relations.set(key, {
                score: initialScore,
                status: RELATION_STATUS.STRANGER,
                thought: "아직 잘 모르는 입주민이다."
            });
        }
    }

    getRelation(idA, idB) {
        return this.relations.get(this._key(idA, idB)) || {
            score: 0,
            status: RELATION_STATUS.STRANGER,
            thought: "관심 없음"
        };
    }

    interact(speaker, listener) {
        this.initPair(speaker, listener);
        this.initPair(listener, speaker);

        const relAtoB = this.getRelation(speaker.id, listener.id);
        const relBtoA = this.getRelation(listener.id, speaker.id);
        const pSpeaker = PERSONALITIES[speaker.personality];
        const pListener = PERSONALITIES[listener.personality];

        // 1. 결정적 관계 돌파 이벤트 판정 (우선순위 최상위)
        const milestone = this._checkMilestoneEvent(speaker, listener, relAtoB, relBtoA);
        if (milestone) {
            return milestone;
        }

        // 2. 일반 대화 카테고리 결정
        let pool = [];
        const isStressed = speaker.needs.hunger < 25 || speaker.needs.energy < 25 || speaker.needs.stress < 25;

        if (isStressed) {
            pool = DIALOGUES.stressed.DEFAULT;
        } else if (relAtoB.status === RELATION_STATUS.RIVAL || relAtoB.score <= -15 || relBtoA.score <= -15) {
            pool = DIALOGUES.hostile.DEFAULT;
        } else if (relAtoB.status === RELATION_STATUS.FRIEND || relAtoB.status === RELATION_STATUS.LOVER || (relAtoB.score >= 15 && relBtoA.score >= 15)) {
            pool = DIALOGUES.friendly[speaker.personality] || DIALOGUES.stranger[speaker.personality];
        } else {
            pool = DIALOGUES.stranger[speaker.personality];
        }

        const chosen = pool[Math.floor(Math.random() * pool.length)];

        // 3. 현실적인 호감도 변화 계산
        let deltaA = chosen.delta;
        let deltaB = chosen.delta;

        if (pListener.clash.includes(speaker.personality)) {
            deltaB = deltaB > 0 ? Math.floor(deltaB * 0.3) : deltaB - 2;
        } else if (pListener.compatible.includes(speaker.personality)) {
            deltaB = deltaB > 0 ? deltaB + 1 : deltaB;
        }

        if (deltaB > 0) {
            deltaB = Math.max(1, Math.round(deltaB * pListener.openness));
        }

        // 점수 상한선: 공식 단계를 밟지 않으면 점수가 일정 선에서 정체됨 (벽)
        const capA = this._getScoreCap(relAtoB.status);
        const capB = this._getScoreCap(relBtoA.status);

        relAtoB.score = Math.max(-100, Math.min(capA, relAtoB.score + deltaA));
        relBtoA.score = Math.max(-100, Math.min(capB, relBtoA.score + deltaB));

        relAtoB.thought = this._generateThought(relAtoB, deltaA);
        relBtoA.thought = this._generateThought(relBtoA, deltaB);

        return {
            isMilestone: false,
            speakerText: chosen.text,
            listenerText: chosen.react,
            deltaA,
            deltaB,
            eventLog: null
        };
    }

    // 관계 단계별 호감도 상한선 (돌파 이벤트 없이는 더 이상 안 오름)
    _getScoreCap(status) {
        if (status === RELATION_STATUS.STRANGER) return 35;
        if (status === RELATION_STATUS.FRIEND) return 80;
        if (status === RELATION_STATUS.UNREQUITED) return 85;
        return 100;
    }

    // 친구 신청 / 연인 고백 / 절교 선언 이벤트
    _checkMilestoneEvent(speaker, listener, relAtoB, relBtoA) {
        // [이벤트 A] 절교 선언 (점수 -40 이하 & 아직 원수가 아닐 때)
        if (relAtoB.score <= -40 && relAtoB.status !== RELATION_STATUS.RIVAL) {
            relAtoB.status = RELATION_STATUS.RIVAL;
            relBtoA.status = RELATION_STATUS.RIVAL;
            relAtoB.thought = "이 사람과는 완벽하게 끝났다.";
            relBtoA.thought = "다시는 마주치고 싶지 않은 상대다.";
            return {
                isMilestone: true,
                speakerText: "우리 이제 서로 아는 척하지 말자. 한계야.",
                listenerText: "나도 바라던 바다. 다신 말 걸지 마.",
                deltaA: -10,
                deltaB: -10,
                eventLog: `[관계 파탄] ${speaker.name}와(과) ${listener.name}이(가) 공식적으로 절교했습니다.`
            };
        }

        // [이벤트 B] 친구 신청 (아는 사이 & 화자 호감도 30 이상)
        if (relAtoB.status === RELATION_STATUS.STRANGER && relAtoB.score >= 30 && Math.random() < 0.45) {
            // 상대방도 호감도가 18 이상이어야 수락
            if (relBtoA.score >= 18) {
                relAtoB.status = RELATION_STATUS.FRIEND;
                relBtoA.status = RELATION_STATUS.FRIEND;
                relAtoB.score += 8;
                relBtoA.score += 8;
                relAtoB.thought = "이제 편하게 속마음을 나눌 수 있는 친구다.";
                relBtoA.thought = "같이 있으면 즐거운 좋은 친구가 생겼다.";
                return {
                    isMilestone: true,
                    speakerText: "우리 꽤 잘 맞는 것 같은데, 이제 편하게 친구 할래?",
                    listenerText: "좋아! 나도 그렇게 생각하고 있었어.",
                    deltaA: 8,
                    deltaB: 8,
                    eventLog: `[관계 발전] ${speaker.name}와(과) ${listener.name}이(가) 친구가 되었습니다.`
                };
            } else {
                relAtoB.score -= 5;
                relAtoB.thought = "아직 나 혼자만 친하다고 생각했나 봐...";
                relBtoA.thought = "갑자기 친구 하자고 해서 조금 부담스러웠다.";
                return {
                    isMilestone: true,
                    speakerText: "우리 이제 친구라고 불러도 되지 않을까?",
                    listenerText: "음... 아직은 조금 더 시간이 필요할 것 같아.",
                    deltaA: -5,
                    deltaB: -2,
                    eventLog: `[친구 거절] ${speaker.name}의 친구 제안을 ${listener.name}이(가) 정중히 거절했습니다.`
                };
            }
        }

        // [이벤트 C] 연인 고백 (친구 또는 짝사랑 상태 & 화자 호감도 75 이상)
        if ((relAtoB.status === RELATION_STATUS.FRIEND || relAtoB.status === RELATION_STATUS.UNREQUITED) && relAtoB.score >= 75 && Math.random() < 0.35) {
            // 상대방 호감도도 65 이상이어야 연인 성사
            if (relBtoA.score >= 65) {
                relAtoB.status = RELATION_STATUS.LOVER;
                relBtoA.status = RELATION_STATUS.LOVER;
                relAtoB.score = 90;
                relBtoA.score = 90;
                relAtoB.thought = "이 빌라에서 가장 소중한 내 연인이다.";
                relBtoA.thought = "마음이 닿아서 정말 다행이야.";
                return {
                    isMilestone: true,
                    speakerText: "더 이상 친구로만 지내긴 힘들어. 나랑 사귈래?",
                    listenerText: "사실 나도 계속 기다리고 있었어. 좋아해.",
                    deltaA: 15,
                    deltaB: 15,
                    eventLog: `[연인 탄생] ${speaker.name}와(과) ${listener.name}이(가) 연인이 되었습니다.`
                };
            } else {
                relAtoB.status = RELATION_STATUS.UNREQUITED;
                relAtoB.score -= 8;
                relBtoA.score -= 4;
                relAtoB.thought = "거절당했지만... 쉽게 마음이 접히지 않는다.";
                relBtoA.thought = "고백을 거절해서 당분간 얼굴 보기가 어색하다.";
                return {
                    isMilestone: true,
                    speakerText: "좋아해. 나랑 정식으로 만나볼 생각 없어?",
                    listenerText: "미안해... 너는 좋은 친구지만 그 이상은 어려워.",
                    deltaA: -8,
                    deltaB: -4,
                    eventLog: `[고백 거절] ${speaker.name}이(가) ${listener.name}에게 고백했지만 거절당했습니다.`
                };
            }
        }

        return null;
    }

    _generateThought(rel, lastDelta) {
        if (rel.status === RELATION_STATUS.LOVER) return "함께 있는 것만으로도 든든한 내 연인.";
        if (rel.status === RELATION_STATUS.RIVAL) return "마주칠 때마다 신경이 곤두서는 최악의 상대.";
        if (rel.status === RELATION_STATUS.UNREQUITED) return "거절당했지만 여전히 자꾸만 시선이 간다.";
        if (lastDelta <= -3) return "방금 대화는 진짜 기분 나빴어.";
        if (rel.status === RELATION_STATUS.FRIEND) return "믿고 의지할 수 있는 빌라의 좋은 친구.";
        if (rel.score >= 25) return "조금만 더 가까워지면 친구가 될 수 있을 것 같아.";
        if (rel.score <= -20) return "이대로 가다간 크게 다툴 것만 같은 기분이다.";
        return "같은 빌라 복도를 오가는 입주민 중 하나.";
    }
}
