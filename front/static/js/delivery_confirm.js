// 画面の取得
const deliverySection = document.getElementById("delivery_section");
const completeSection = document.getElementById("complete_section");
const revisionArea = document.getElementById("revision_area");
const revisionMessage = document.getElementById("revision_message");
const feedbackMessage = document.getElementById("feedback_message");


// 納品情報
const deliveryStatus = document.getElementById("delivery_status");
const requestTitle = document.getElementById("request_title");
const supporterName = document.getElementById("supporter_name");
const deliveryDate = document.getElementById("delivery_date");
const deliveryCount = document.getElementById("delivery_count");
const deliveryMessage = document.getElementById("delivery_message");


// 操作ボタン
const revisionButton = document.getElementById("revision_button");
const cancelRevision = document.getElementById("cancel_revision");
const submitRevision = document.getElementById("submit_revision");
const approveButton = document.getElementById("approve_button");


// URLから取引IDを取得
const params = new URLSearchParams(window.location.search);
const transactionId = params.get("transactionId");


// 取引状態
let transactionStatus = "delivered";
let submittingTransaction = false;


// 取引状態を表示
function showTransaction() {

 // 取引終了
 if (transactionStatus === "complete" || transactionStatus === "reviewed") {
  deliverySection.hidden = true;
  completeSection.hidden = false;

  revisionArea.hidden = true;
  feedbackMessage.textContent = "";

  return;
 }

 // 納品確認画面
 deliverySection.hidden = false;
 completeSection.hidden = true;

 // 修正待ち
 if (transactionStatus === "revision_requested") {
  deliveryStatus.textContent = "修正待ち";

  revisionButton.disabled = true;
  approveButton.disabled = true;

  revisionArea.hidden = true;

  feedbackMessage.textContent =
   "修正依頼を送信済みです。再納品をお待ちください。";

  return;
 }

 // 納品済み・確認待ち
 deliveryStatus.textContent = "確認待ち";

 revisionButton.disabled = false;
 approveButton.disabled = false;

 feedbackMessage.textContent = "";
}


// 修正入力欄を開く
revisionButton.addEventListener("click", function () {

 if (transactionStatus !== "delivered" || submittingTransaction) {
  return;
 }

 revisionArea.hidden = false;
 revisionMessage.focus();

});


// 修正入力欄を閉じる
cancelRevision.addEventListener("click", function () {

 if (submittingTransaction) {
  return;
 }

 revisionArea.hidden = true;
 revisionMessage.value = "";
 feedbackMessage.textContent = "";

});


// 修正依頼を送信
submitRevision.addEventListener("click", function () {

 // 二重送信防止
 if (submittingTransaction || transactionStatus !== "delivered") {
  return;
 }

 // 入力チェック
 const message = revisionMessage.value.trim();

 if (message === "") {
  feedbackMessage.textContent = "修正内容を入力してください。";
  revisionMessage.focus();
  return;
 }

 // 送信中に変更
 submittingTransaction = true;
 submitRevision.disabled = true;

 // バックエンド連携用の修正依頼データ
 const revisionData = {
  transactionId: transactionId,
  message: message,
  status: "revision_requested"
 };

 // バックエンド連携時はここでrevisionDataを送信する
 // 現在はフロントエンド内で画面の状態を変更する

 // 修正待ちに変更
 transactionStatus = revisionData.status;

 // 入力内容を戻す
 revisionMessage.value = "";
 revisionArea.hidden = true;

 // 送信状態を戻す
 submittingTransaction = false;
 submitRevision.disabled = false;

 // 画面を更新
 showTransaction();

});


// 納品承認
approveButton.addEventListener("click", function () {

 // 二重送信防止
 if (submittingTransaction || transactionStatus !== "delivered") {
  return;
 }

 // 確認ダイアログ
 if (!window.confirm("納品を承認して取引を終了しますか？")) {
  return;
 }

 // 送信中に変更
 submittingTransaction = true;
 approveButton.disabled = true;

 // バックエンド連携用の承認データ
 const approvalData = {
  transactionId: transactionId,
  status: "complete"
 };

 // バックエンド連携時はここでapprovalDataを送信する
 // 現在はフロントエンド内で画面の状態を変更する

 // 取引終了に変更
 transactionStatus = approvalData.status;

 // 送信状態を戻す
 submittingTransaction = false;

 // 画面を更新
 showTransaction();

});


// 再納品されたときの画面更新
function showRedelivery() {

 // 取引終了後は変更しない
 if (transactionStatus === "complete" || transactionStatus === "reviewed") {
  return;
 }

 // 納品済みに戻す
 transactionStatus = "delivered";

 // 修正入力欄を閉じる
 revisionArea.hidden = true;
 revisionMessage.value = "";

 // 画面を更新
 showTransaction();

}


// 初期表示
showTransaction();