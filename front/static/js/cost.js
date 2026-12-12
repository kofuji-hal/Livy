document.addEventListener("DOMContentLoaded", function () {

  const decisionButtons = document.querySelectorAll(".paymentButton");
  const decisionModal = document.getElementById("decisionModal");
  const decisionModalTitle = document.getElementById("decisionModalTitle");
  const decisionYesButton = document.getElementById("decisionYesButton");
  const decisionNoButton = document.getElementById("decisionNoButton");

  const paymentSection = document.querySelector(".paymentSection");
  const costTitle = paymentSection?.querySelector(".costh2");
  const paymentRadios = document.querySelectorAll('input[name="paymentMethod"]');
  const paymentInputs = document.querySelectorAll(".paymentPanel input, .paymentPanel select");
  const expirationDate = document.getElementById("expirationDate");

  let modalStep = "purchase";


  /* 入力欄のエラーを表示 */
  function showPaymentError(input, message) {
    const formGroup = input.closest(".paymentFormGroup");

    if (!formGroup) return;

    const oldError = formGroup.querySelector(".paymentError");

    if (oldError) {
      oldError.remove();
    }

    const errorMessage = document.createElement("p");

    errorMessage.classList.add("paymentError");
    errorMessage.textContent = message;

    input.before(errorMessage);

    input.classList.add("paymentInputError");
    input.setAttribute("aria-invalid", "true");
  }


  /* 入力欄のエラーを削除 */
  function clearPaymentError(input) {
    const formGroup = input.closest(".paymentFormGroup");

    if (!formGroup) return;

    const errorMessage = formGroup.querySelector(".paymentError");

    if (errorMessage) {
      errorMessage.remove();
    }

    input.classList.remove("paymentInputError");
    input.removeAttribute("aria-invalid");
  }


  /* 入力欄のエラーをすべて削除 */
  function clearAllPaymentErrors() {
    document.querySelectorAll(".paymentError").forEach(function (error) {
      error.remove();
    });

    document.querySelectorAll(".paymentInputError").forEach(function (input) {
      input.classList.remove("paymentInputError");
      input.removeAttribute("aria-invalid");
    });
  }


  /* 決済方法未選択エラーを表示 */
  function showPaymentSelectError() {
    if (paymentSection) {
      paymentSection.classList.add("paymentSelectError");
    }

    const oldError = document.querySelector(".paymentSelectErrorMessage");

    if (oldError) return;

    if (costTitle) {
      const errorMessage = document.createElement("p");

      errorMessage.classList.add("paymentSelectErrorMessage");
      errorMessage.textContent = "いずれかを選択してください。";

      costTitle.appendChild(errorMessage);
    }
  }


  /* 決済方法未選択エラーを削除 */
  function clearPaymentSelectError() {
    if (paymentSection) {
      paymentSection.classList.remove("paymentSelectError");
    }

    const errorMessage = document.querySelector(".paymentSelectErrorMessage");

    if (errorMessage) {
      errorMessage.remove();
    }
  }


  /* 購入確認モーダルを表示 */
  function showPurchaseConfirmModal() {
    if (
      !decisionModal ||
      !decisionModalTitle ||
      !decisionYesButton ||
      !decisionNoButton
    ) {
      return;
    }

    modalStep = "purchase";

    decisionModalTitle.textContent = "本当に購入を確定しますか？";
    decisionYesButton.textContent = "はい";
    decisionNoButton.textContent = "いいえ";

    decisionModal.style.display = "flex";
  }


  /* 確認モーダルを閉じる */
  function closeDecisionModal() {
    if (!decisionModal) return;

    decisionModal.style.display = "none";
    modalStep = "purchase";
  }


  /* 決済方法を変更したとき */
  paymentRadios.forEach(function (radio) {
    radio.addEventListener("change", function () {
      clearPaymentSelectError();
      clearAllPaymentErrors();
    });
  });


  /* 有効期限にスラッシュを自動入力 */
  if (expirationDate) {
    expirationDate.addEventListener("input", function () {
      let value = expirationDate.value;

      value = value.replace(/\//g, "");

      if (/^[0-9]{0,4}$/.test(value)) {
        if (value.length >= 2) {
          value = value.slice(0, 2) + "/" + value.slice(2, 4);
        }

        expirationDate.value = value;
      }

      clearPaymentError(expirationDate);
    });
  }


  /* 入力し直したらエラーを削除 */
  paymentInputs.forEach(function (input) {

    if (input !== expirationDate) {
      input.addEventListener("input", function () {
        clearPaymentError(input);
      });
    }

    input.addEventListener("change", function () {
      clearPaymentError(input);
    });

  });


  /* 決済内容を確認するボタン */
  decisionButtons.forEach(function (decisionButton) {

    decisionButton.addEventListener("click", function () {

      clearAllPaymentErrors();
      clearPaymentSelectError();

      const selectedPayment = document.querySelector(
        'input[name="paymentMethod"]:checked'
      );


      /* 決済方法が選択されていない */
      if (!selectedPayment) {

        showPaymentSelectError();

        if (paymentSection) {
          paymentSection.scrollIntoView({
            behavior: "smooth",
            block: "center"
          });
        }

        return;
      }


      /* 選択された決済方法を取得 */
      const paymentItem = selectedPayment.closest(".paymentItem");

      if (!paymentItem) return;


      /* 選択された決済方法の入力欄だけ取得 */
      const inputs = paymentItem.querySelectorAll(
        ".paymentPanel input, .paymentPanel select"
      );

      let hasError = false;
      let firstErrorInput = null;


      /* 入力チェック */
      inputs.forEach(function (input) {

        const value = input.value.trim();

        let message = "";


        /* 未入力チェック */
        if (value === "") {

          if (input.id === "cardNumber") {
            message = "カード番号を入力してください。";
          }

          else if (input.id === "expirationDate") {
            message = "有効期限を入力してください。";
          }

          else if (input.id === "securityCode") {
            message = "セキュリティコードを入力してください。";
          }

          else if (input.id === "convenienceStore") {
            message = "コンビニを選択してください。";
          }

          else if (input.id === "bankName") {
            message = "銀行名を入力してください。";
          }

          else if (input.id === "branchName") {
            message = "支店名を入力してください。";
          }

          else if (input.id === "accountType") {
            message = "口座種別を選択してください。";
          }

          else if (input.id === "accountNumber") {
            message = "口座番号を入力してください。";
          }

          else if (input.id === "accountHolder") {
            message = "口座名義を入力してください。";
          }

          else {
            message = "入力してください。";
          }

        }


        /* カード番号チェック */
        else if (input.id === "cardNumber") {

          const cardNumber = value.replace(/\s/g, "");

          if (!/^[0-9]+$/.test(cardNumber)) {
            message = "カード番号は半角数字で入力してください。";
          }

        }


        /* 有効期限チェック */
        else if (input.id === "expirationDate") {

          const expirationPattern =
            /^(0[1-9]|1[0-2])\/[0-9]{2}$/;

          if (!expirationPattern.test(value)) {
            message =
              "有効期限はMM/YYの形式で入力してください。";
          }

        }


        /* セキュリティコードチェック */
        else if (input.id === "securityCode") {

          if (!/^[0-9]+$/.test(value)) {
            message =
              "セキュリティコードは半角数字で入力してください。";
          }

        }


        /* 口座番号チェック */
        else if (input.id === "accountNumber") {

          if (!/^[0-9]+$/.test(value)) {
            message =
              "口座番号は半角数字で入力してください。";
          }

        }


        /* エラー表示 */
        if (message !== "") {

          showPaymentError(input, message);

          if (!firstErrorInput) {
            firstErrorInput = input;
          }

          hasError = true;
        }

      });


      /* 入力エラーがある場合 */
      if (hasError) {

        if (firstErrorInput) {

          firstErrorInput.focus();

          firstErrorInput.scrollIntoView({
            behavior: "smooth",
            block: "center"
          });

        }

        return;
      }


      /* エラーがなければ確認モーダル */
      showPurchaseConfirmModal();

    });

  });


  /* モーダル「はい」 */
  if (decisionModal && decisionYesButton) {

    decisionYesButton.addEventListener("click", function () {

      /* 購入確定確認 */
      if (modalStep === "purchase") {

        /*
         バックエンドへ決済情報を送信し、決済処理・DB保存を実行する
         サーバー側の処理が成功した場合のみ、次のモーダルへ進む
        */

        modalStep = "chat";

        decisionModalTitle.textContent =
          "取引チャットへ遷移しますか？";

        return;
      }


      /* チャット画面へ */
      if (modalStep === "chat") {
        window.location.href = "chat.html";
      }

    });

  }


  /* モーダル「いいえ」 */
  if (decisionModal && decisionNoButton) {

    decisionNoButton.addEventListener("click", function () {

      /* 購入確認なら閉じる */
      if (modalStep === "purchase") {

        closeDecisionModal();

        return;
      }


      /* チャットへ行かない場合はマイページ */
      if (modalStep === "chat") {
        window.location.href = "myPage.html";
      }

    });

  }


  /* モーダル背景クリック */
  if (decisionModal) {

    decisionModal.addEventListener("click", function (event) {

      if (
        event.target === decisionModal &&
        modalStep === "purchase"
      ) {
        closeDecisionModal();
      }

    });

  }


  /* Escapeキー */
  document.addEventListener("keydown", function (event) {

    if (
      event.key === "Escape" &&
      decisionModal &&
      decisionModal.style.display === "flex" &&
      modalStep === "purchase"
    ) {
      closeDecisionModal();
    }

  });

});