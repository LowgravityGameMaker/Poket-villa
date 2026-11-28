
import { WORLD_CONFIG, PERSONALITIES } from './config.js';

export class Character {
    constructor({ id, name, personality, color, x }) {
        this.id = id;
        this.name = name;
        this.personality = personality;
        this.color = color; // 임시 도트 캐릭터 메인 색상 (추후 스프라이트로 교체)

        // 위치 및 이동 상태
        this.x = x;
        this.y = WORLD_CONFIG.groundY;
        this.width = 24;
        this.height = 36;
        this.dir = 1; // 1: 오른쪽, -1: 왼쪽
        this.speed = personality === 'HYPER' ? 55 : (personality === 'CALM' ? 30 : 40);

        // AI 행동 상태: 'IDLE' | 'WALK' | 'TALK' | 'REST'
        this.state = 'WALK';
        this.stateTimer = 2 + Math.random() * 3;
        this.targetX = null;

        // 4대 욕구 (0 ~ 100, 높을수록 양호 / stress는 '평온' 수치로 높을수록 안정)
        this.needs = {
            hunger: 75 + Math.random() * 20,
            energy: 80 + Math.random() * 20,
            social: 70 + Math.random() * 20,
            stress: 85 + Math.random() * 15
        };

        // 말풍선 & 대화 쿨타임
        this.speechBubble = null;
        this.speechTimer = 0;
        this.cooldowns = new Map(); // otherId -> 남은 쿨타임(초)
    }

    getStateLabel() {
        const map = {
            IDLE: '멍 때리는 중',
            WALK: '복도 산책 중',
            TALK: '대화 나누는 중',
            REST: '휴식 취하는 중'
        };
        return map[this.state] || '대기 중';
    }

    say(text, duration = 4) {
        this.speechBubble = text;
        this.speechTimer = duration;
    }

    // 관리자 개입: 특정 X좌표로 강제 이동
    forceMoveTo(targetX) {
        this.targetX = Math.max(30, Math.min(WORLD_CONFIG.width - 30, targetX));
        this.state = 'WALK';
        this.stateTimer = 10;
        this.say("어? 왜 이쪽으로 가고 싶지...", 2.5);
    }

    update(dt) {
        // 말풍선 타이머 감소
        if (this.speechTimer > 0) {
            this.speechTimer -= dt;
            if (this.speechTimer <= 0) this.speechBubble = null;
        }

        // 대화 쿨타임 감소
        for (const [otherId, time] of this.cooldowns.entries()) {
            if (time - dt <= 0) this.cooldowns.delete(otherId);
            else this.cooldowns.set(otherId, time - dt);
        }

        // 대화 중에는 제자리 정지
        if (this.state === 'TALK') {
            this.stateTimer -= dt;
            if (this.stateTimer <= 0) {
                this.state = 'IDLE';
                this.stateTimer = 1.5;
            }
            return;
        }

        // 강제 이동 목표가 있는 경우
        if (this.targetX !== null) {
            const diff = this.targetX - this.x;
            if (Math.abs(diff) < 5) {
                this.targetX = null;
                this.state = 'IDLE';
                this.stateTimer = 2;
            } else {
                this.dir = diff > 0 ? 1 : -1;
                this.x += this.dir * (this.speed * 1.3) * dt;
            }
            return;
        }

        // 자율 AI 상태 머신
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
            this._pickNextAction();
        }

        if (this.state === 'WALK') {
            this.x += this.dir * this.speed * dt;
            if (this.x < 30) {
                this.x = 30;
                this.dir = 1;
            } else if (this.x > WORLD_CONFIG.width - 30) {
                this.x = WORLD_CONFIG.width - 30;
                this.dir = -1;
            }
        }
    }

    _pickNextAction() {
        // 피곤하면 휴식 확률 증가
        if (this.needs.energy < 30 && Math.random() < 0.6) {
            this.state = 'REST';
            this.stateTimer = 4 + Math.random() * 3;
            return;
        }

        const rand = Math.random();
        if (rand < 0.55) {
            this.state = 'WALK';
            this.dir = Math.random() < 0.5 ? 1 : -1;
            this.stateTimer = 2 + Math.random() * 4;
        } else {
            this.state = 'IDLE';
            this.stateTimer = 1.5 + Math.random() * 2.5;
        }
    }

    // 1초마다 호출되는 욕구 변화
    tickNeeds() {
        const p = PERSONALITIES[this.personality];
        this.needs.hunger = Math.max(0, this.needs.hunger - 0.5);
        this.needs.social = Math.max(0, this.needs.social - p.socialDecay);

        if (this.state === 'REST') {
            this.needs.energy = Math.min(100, this.needs.energy + 2.5);
            this.needs.stress = Math.min(100, this.needs.stress + 1.0);
        } else {
            this.needs.energy = Math.max(0, this.needs.energy - 0.4);
        }

        // 배고픔이나 피로가 심하면 평온(스트레스 반비례) 수치 하락
        if (this.needs.hunger < 20 || this.needs.energy < 20) {
            this.needs.stress = Math.max(0, this.needs.stress - 0.8);
        }
    }

    // 임시 픽셀 캐릭터 렌더링 (추후 파츠별 스프라이트로 교체 예정)
    draw(ctx, isSelected) {
        const drawX = Math.round(this.x - this.width / 2);
        const drawY = Math.round(this.y - this.height);

        // 선택 표시 화살표
        if (isSelected) {
            ctx.fillStyle = '#60a5fa';
            ctx.beginPath();
            ctx.moveTo(this.x, drawY - 12);
            ctx.lineTo(this.x - 6, drawY - 20);
            ctx.lineTo(this.x + 6, drawY - 20);
            ctx.fill();
        }

        // 그림자
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(drawX + 2, this.y - 3, this.width - 4, 5);

        // 몸통 (도트 느낌의 각진 픽셀 블록)
        ctx.fillStyle = this.color;
        ctx.fillRect(drawX + 4, drawY + 14, 16, 18);

        // 머리
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(drawX + 4, drawY, 16, 14);

        // 눈 (바라보는 방향 반영)
        ctx.fillStyle = '#18181b';
        const eyeOffset = this.dir === 1 ? 12 : 6;
        if (this.state === 'REST') {
            ctx.fillRect(drawX + eyeOffset, drawY + 7, 4, 2); // 감은 눈
        } else {
            ctx.fillRect(drawX + eyeOffset, drawY + 5, 3, 4); // 뜬 눈
        }

        // 이름표
        ctx.fillStyle = '#e4e4e7';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(this.name, this.x, this.y + 13);

        // 말풍선 렌더링
        if (this.speechBubble) {
            this._drawSpeechBubble(ctx, this.x, drawY - 24, this.speechBubble);
        }
    }

    _drawSpeechBubble(ctx, x, y, text) {
        ctx.font = '11px sans-serif';
        const maxWidth = 150;
        const displayText = text.length > 22 ? text.slice(0, 21) + '…' : text;
        const textWidth = Math.min(maxWidth, ctx.measureText(displayText).width);
        const boxW = textWidth + 14;
        const boxH = 22;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - boxW / 2, y - boxH, boxW, boxH);
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - boxW / 2, y - boxH, boxW, boxH);

        ctx.fillStyle = '#18181b';
        ctx.textAlign = 'center';
        ctx.fillText(displayText, x, y - 7);
    }
}
