import { PERSONALITIES, RELATION_STATUS } from './config.js?v=5';
import { DIALOGUES } from './dialogue.js?v=5';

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

        // 1. 결정적 관계 이벤트 판정 (친구 신청, 고백, 절교)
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
        } else if (
            relAtoB.status === RELATION_STATUS.FRIEND ||
            relAtoB.status === RELATION_STATUS.LOVER ||
            relAtoB.status === RELATION_STATUS.UNREQUITED ||
            (relAtoB.score >= 15 && relBtoA.score >= 15)
        ) {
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

        const capA = this._getScoreCap(relAtoB.status);
        const capB = this._getScoreCap(relBtoA.status);

        relAtoB.score = Math.max(-100, Math.min(capA, relAtoB.score + deltaA));
        relBtoA.score = Math.max(-100, Math.min(capB, relBtoA.score + deltaB));

        // 4. 일방적 감정 변화 체크 (짝사랑 자각 및 마음 정리)
        let privateLog = null;
        privateLog = this._updateOneSidedFeelings(speaker, listener, relAtoB) || privateLog;
        privateLog = this._updateOneSidedFeelings(listener, speaker, relBtoA) || privateLog;

        relAtoB.thought = this._generateThought(relAtoB, deltaA);
        relBtoA.thought = this._generateThought(relBtoA, deltaB);

        return {
            isMilestone: false,
            speakerText: chosen.text,
            listenerText: chosen.react,
            deltaA,
            deltaB,
            eventLog: privateLog
        };
    }

    // 대화 후 혼자 속으로 짝사랑을 자각하거나 마음을 접는 일방적 심리 처리
    _updateOneSidedFeelings(subject, target, rel) {
        // 친구(또는 아는 사이) 상태에서 호감도가 55점 이상 쌓이면 혼자 짝사랑 자각
        if ((rel.status === RELATION_STATUS.FRIEND || rel.status === RELATION_STATUS.STRANGER) && rel.score >= 55) {
            rel.status = RELATION_STATUS.UNREQUITED;
            return `[감정 자각] ${subject.name}이(가) ${target.name}을(를) 남몰래 짝사랑하기 시작했습니다.`;
        }

        // 짝사랑 중인데 호감도가 40점 미만으로 식으면 혼자 마음 정리
        if (rel.status === RELATION_STATUS.UNREQUITED && rel.score < 40) {
            rel.status = rel.score >= 18 ? RELATION_STATUS.FRIEND : RELATION_STATUS.STRANGER;
            return `[마음 정리] ${subject.name}이(가) ${target.name}에 대한 짝사랑을 조용히 접었습니다.`;
        }

        return null;
    }

    _getScoreCap(status) {
        if (status === RELATION_STATUS.STRANGER) return 35;
        if (status === RELATION_STATUS.FRIEND) return 80;
        if (status === RELATION_STATUS.UNREQUITED) return 85;
        return 100;
    }

    _checkMilestoneEvent(speaker, listener, relAtoB, relBtoA) {
        // [이벤트 A] 절교 선언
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

        // [이벤트 B] 친구 신청 (아직 공식 친구가 아닐 때, 짝사랑 중이라도 겉으론 친구 신청 가능)
        if (relAtoB.status === RELATION_STATUS.STRANGER && relAtoB.score >= 30 && Math.random() < 0.45) {
            if (relBtoA.score >= 18) {
                relAtoB.status = relAtoB.score >= 55 ? RELATION_STATUS.UNREQUITED : RELATION_STATUS.FRIEND;
                relBtoA.status = relBtoA.score >= 55 ? RELATION_STATUS.UNREQUITED : RELATION_STATUS.FRIEND;
                relAtoB.score += 6;
                relBtoA.score += 6;
                relAtoB.thought = "이제 편하게 대화를 나눌 수 있는 사이가 되었다.";
                relBtoA.thought = "같이 있으면 즐거운 좋은 친구가 생겼다.";
                return {
                    isMilestone: true,
                    speakerText: "우리 꽤 잘 맞는 것 같은데, 이제 편하게 친구 할래?",
                    listenerText: "좋아! 나도 그렇게 생각하고 있었어.",
                    deltaA: 6,
                    deltaB: 6,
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

        // [이벤트 C] 연인 고백 (반드시 '짝사랑 중'을 자각한 상태에서 호감도 75 이상일 때만 고백!)
        if (relAtoB.status === RELATION_STATUS.UNREQUITED && relAtoB.score >= 75 && Math.random() < 0.35) {
            // 상대방도 호감도가 60 이상이거나 이미 짝사랑 중이면 수락
            if (relBtoA.score >= 60 || relBtoA.status === RELATION_STATUS.UNREQUITED) {
                relAtoB.status = RELATION_STATUS.LOVER;
                relBtoA.status = RELATION_STATUS.LOVER;
                relAtoB.score = 90;
                relBtoA.score = 90;
                relAtoB.thought = "드디어 마음이 닿았다. 이 빌라에서 가장 소중한 사람.";
                relBtoA.thought = "나 역시 같은 마음이었다. 함께라서 다행이야.";
                return {
                    isMilestone: true,
                    speakerText: "더 이상 혼자 좋아하기엔 힘들어. 나랑 사귈래?",
                    listenerText: "사실 나도 계속 같은 마음이었어. 좋아해.",
                    deltaA: 15,
                    deltaB: 15,
                    eventLog: `[연인 탄생] ${speaker.name}의 고백으로 ${listener.name}와(과) 연인이 되었습니다.`
                };
            } else {
                relAtoB.score -= 10;
                relBtoA.score -= 4;
                relAtoB.thought = "차였지만... 당장 마음이 정리되지는 않는다.";
                relBtoA.thought = "고백을 거절해서 당분간 마주치기가 어색하다.";
                return {
                    isMilestone: true,
                    speakerText: "좋아해. 친구가 아니라 연인으로 만나고 싶어.",
                    listenerText: "미안해... 너는 좋은 친구지만 그 이상은 어려워.",
                    deltaA: -10,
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
        if (rel.status === RELATION_STATUS.UNREQUITED) {
            if (rel.score >= 70) return "이제는 더 이상 마음을 숨기기 어려울 것 같아...";
            return "자꾸만 시선이 가고 신경 쓰인다. 분명 좋아하는 거겠지.";
        }
        if (lastDelta <= -3) return "방금 대화는 진짜 기분 나빴어.";
        if (rel.status === RELATION_STATUS.FRIEND) return "믿고 의지할 수 있는 빌라의 좋은 친구.";
        if (rel.score >= 25) return "조금만 더 가까워지면 친구가 될 수 있을 것 같아.";
        if (rel.score <= -20) return "이대로 가다간 크게 다툴 것만 같은 기분이다.";
        return "같은 빌라 복도를 오가는 입주민 중 하나.";
    }
}
