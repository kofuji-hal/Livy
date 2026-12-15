// 画面の取得
const deliverySection = document.getElementById("delivery_section");
const completeSection = document.getElementById("complete_section");
const revisionArea = document.getElementById("revision_area");
const revisionMessage = document.getElementById("revision_message");
const feedbackMessage = document.getElementById("feedback_message");

const transactionKey = "livy_demo_transaction_1";

// 保存済み状態を表示
function showTransaction() {
    const state = localStorage.getItem(transactionKey);

    if (state === "complete" || state === "reviewed") {
        deliverySection.hidden = true;
        completeSection.hidden = false;

    } else if (state === "revision_requested") {
        document.getElementById("delivery_status").textContent = "修正待ち";
        document.getElementById("revision_button").disabled = true;
        document.getElementById("approve_button").disabled = true;

        feedbackMessage.textContent =
            "修正依頼を送信済みです。再納品をお待ちください。";
    }
}

// 修正入力欄を開く
document.getElementById("revision_button").addEventListener("click", function () {
    revisionArea.hidden = false;
    revisionMessage.focus();
});

// 修正入力欄を閉じる
document.getElementById("cancel_revision").addEventListener("click", function () {
    revisionArea.hidden = true;
});

// 修正依頼を送信
document.getElementById("submit_revision").addEventListener("click", function () {

    if (!revisionMessage.value.trim()) {
        feedbackMessage.textContent = "修正内容を入力してください。";
        return;
    }

    localStorage.setItem(transactionKey, "revision_requested");

    revisionArea.hidden = true;
    showTransaction();
});

// 納品承認
document.getElementById("approve_button").addEventListener("click", function () {

    if (!window.confirm("納品を承認して取引を終了しますか？")) {
        return;
    }

    localStorage.setItem(transactionKey, "complete");

    showTransaction();
});

showTransaction();