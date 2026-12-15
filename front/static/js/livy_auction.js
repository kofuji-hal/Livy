'use strict';

const auction = document.getElementById('auction');
const timer = document.getElementById('auction-timer');
const statusText = document.getElementById('auction-status');
const list = document.getElementById('auction-bids');
const contract = document.getElementById('auction-contract');
const labels = {'01': '入札中', '02': '落札', '03': '落選', '04': '取消'};
const money = new Intl.NumberFormat('ja-JP');
let state;
let offset = 0;
let lastBids = '';

function render(result) {
    state = result;
    offset = Date.parse(result.server_time) - Date.now();
    const active = state.status === '01';
    const text = active ? '入札受付中' :
        state.own_state === '02' ? 'あなたが落札しました' :
        state.own_state === '03' ? '今回は落選しました' :
        state.status === '05' ? '募集終了' : '落札確定';
    if (statusText.textContent !== text) statusText.textContent = text;
    const signature = JSON.stringify(result.bids);
    if (lastBids !== signature) {
        lastBids = signature;
        list.replaceChildren(...result.bids.map((bid) => {
            const item = document.createElement('li');
            item.textContent = `入札 #${bid.id}：${money.format(bid.amount)} 円 / ${labels[bid.state]}${bid.own ? '（あなたの入札）' : ''}`;
            return item;
        }));
    }
    if (Number.isInteger(result.contract_id)) {
        contract.href = '/contracts/' + result.contract_id;
        contract.hidden = false;
    }
    if (!active) {
        document.querySelectorAll('[data-auction-controls]').forEach((el) => { el.hidden = true; });
    }
    tick();
}

function tick() {
    if (state.status !== '01') {
        timer.textContent = '';
        return;
    }
    const seconds = Math.max(0, Math.ceil((Date.parse(state.deadline) - Date.now() - offset) / 1000));
    timer.textContent = seconds ? `残り ${Math.floor(seconds / 3600)}時間${Math.floor(seconds / 60) % 60}分${seconds % 60}秒` : '締切。結果を確認中…';
}

async function refresh() {
    try {
        const response = await fetch(auction.dataset.url, {cache: 'no-store'});
        if (response.status === 401 || response.status === 404) {
            statusText.textContent = '入札状況を更新できません。画面を開き直してください。';
            return;
        }
        if (!response.ok) throw new Error('status');
        render(await response.json());
    } catch {
        statusText.textContent = '入札状況の更新を再試行中…';
    }
    if (state.status === '01') setTimeout(refresh, 1000);
}

render(JSON.parse(document.getElementById('auction-initial').textContent));
if (state.status === '01') {
    const timerId = setInterval(() => {
        if (state.status !== '01') clearInterval(timerId);
        else tick();
    }, 1000);
    setTimeout(refresh, 1000);
}
