import { getDatabase, saveNewSubject, markAsMastered, getMasteredIds, deleteSubject as deleteSubjectData } from './data.js';
import { QuizSession } from './quiz.js';
import { View } from './view.js';

const appContainer = document.getElementById('app');
let currentSession = null; 
let questionStartedAt = 0;
let editingIndex = null; // ZMIENNA POMOCNICZA DO EDYCJI

let draftSubject = {
    name: "",
    questions: [],
    id: null
};

const Controller = {
    init: () => {
        Controller.loadTheme();
        Controller.goHome();
    },

    // --- MOTYWY ---
    toggleTheme: () => {
        const themeLink = document.getElementById('theme-style');
        const currentTheme = themeLink.getAttribute('href');
        let newTheme = currentTheme.includes('style.css') && !currentTheme.includes('dark') 
            ? 'css/style_dark.css' : 'css/style.css';
        
        localStorage.setItem('app_theme', newTheme.includes('dark') ? 'dark' : 'light');
        themeLink.setAttribute('href', newTheme);
        const themeBtn = document.querySelector('.theme-toggle-btn');
        if (themeBtn) themeBtn.textContent = Controller.getThemeIcon();
    },

    loadTheme: () => {
        const savedTheme = localStorage.getItem('app_theme');
        const themeLink = document.getElementById('theme-style');
        themeLink.setAttribute('href', savedTheme === 'dark' ? 'css/style_dark.css' : 'css/style.css');
    },

    getThemeIcon: () => localStorage.getItem('app_theme') === 'dark' ? '☼' : '☾',

    goHome: () => {
        const db = getDatabase();
        let html = `<button class="theme-toggle-btn" aria-label="Zmień motyw" title="Zmień motyw" onclick="window.app.toggleTheme()">${Controller.getThemeIcon()}</button><h1>Moje Quizy</h1>`;
        html += `<button class="btn btn-create" onclick="window.app.openCreator()">+ Dodaj własną bazę</button>`;
        html += `<div class="home-import">
             <input type="file" id="import-file" accept=".json" style="display:none" onchange="window.app.handleFileImport(this)">
             <button class="btn btn-import" onclick="document.getElementById('import-file').click()">Szybki import</button>
        </div>
        <div class="empty-state home-empty"><p>Nie masz jeszcze bazy pytań. Dodaj własną bazę lub zaimportuj plik JSON, korzystając z przycisków powyżej.</p></div>`;
        html += db.map(s => View.homeCard(s)).join('');
        appContainer.innerHTML = html;
    },

    // --- KREATOR ---
    openCreator: () => {
        draftSubject = { name: "", questions: [], id: null };
        editingIndex = null; // RESETUJEMY INDEX PRZY OTWARCIU KREATORA
        appContainer.innerHTML = `<button class="theme-toggle-btn" aria-label="Zmień motyw" title="Zmień motyw" onclick="window.app.toggleTheme()">${Controller.getThemeIcon()}</button>` + View.creator();
        Controller.initCreator();
    },

    editSubject: (id) => {
        const db = getDatabase();
        const subject = db.find(s => s.id === id);
        if (!subject) return;
        draftSubject = JSON.parse(JSON.stringify(subject));
        editingIndex = null; // RESETUJEMY INDEX PRZY OTWARCIU EDYCJI BAZY
        appContainer.innerHTML = `<button class="theme-toggle-btn" aria-label="Zmień motyw" title="Zmień motyw" onclick="window.app.toggleTheme()">${Controller.getThemeIcon()}</button>` + View.creator();
        document.getElementById('new-subject-name').value = draftSubject.name;
        Controller.updateDraftList();
        Controller.initCreator();
    },

    initCreator: () => {
        const answersWrap = document.getElementById('answers-wrap');
        answersWrap.innerHTML = ''; 
        for(let i = 0; i < 4; i++) answersWrap.innerHTML += View.answerInput(i);
    },

    addAnswerField: (value = "", isChecked = false) => {
        const answersWrap = document.getElementById('answers-wrap');
        const count = answersWrap.children.length;
        answersWrap.innerHTML += View.answerInput(count, value, isChecked);
    },

    removeAnswerField: (index) => {
        const rows = Array.from(document.querySelectorAll('.answer-row'));
        const newData = rows.map(row => ({
            text: row.querySelector('.answer-text').value,
            checked: row.querySelector('input[type="checkbox"]').checked
        }));
        newData.splice(index, 1);
        const answersWrap = document.getElementById('answers-wrap');
        answersWrap.innerHTML = '';
        newData.forEach((data, i) => Controller.addAnswerField(data.text, data.checked));
    },

    saveQuestionToDraft: () => {
        const qText = document.getElementById('q-text').value.trim();
        const rows = Array.from(document.querySelectorAll('.answer-row'));
        const answers = rows.map(r => r.querySelector('.answer-text').value.trim()).filter(v => v !== '');
        const correct = rows.map((r, i) => r.querySelector('input[type="checkbox"]').checked ? i : null).filter(v => v !== null);

        if(!qText || answers.length < 2 || correct.length === 0){
            alert("Wpisz pytanie, min. 2 odpowiedzi i zaznacz przynajmniej jedną poprawną!");
            return;
        }

        // Jeśli edytujemy, zachowaj stare ID, jeśli nowe - generuj
        const qId = (editingIndex !== null) ? draftSubject.questions[editingIndex].id : Date.now();

        const questionObj = { id: qId, text: qText, answers, correct };

        if (editingIndex !== null) {
            // AKTUALIZACJA W MIEJSCU
            draftSubject.questions[editingIndex] = questionObj;
            editingIndex = null; // Resetujemy po zapisie
        } else {
            // DODANIE NA KONIEC
            draftSubject.questions.push(questionObj);
        }

        document.getElementById('q-text').value = '';
        Controller.initCreator();
        Controller.updateDraftList();
    },

    updateDraftList: () => {
        document.getElementById('q-count').textContent = draftSubject.questions.length;
        document.getElementById('draft-list').innerHTML = draftSubject.questions.length ? 
            draftSubject.questions.map((q, idx) => View.draftItem(q, idx)).join('') : 
            '<p style="padding:10px; opacity:0.7">Brak pytań.</p>';
        Controller.renderMath();
    },

    editDraftQuestion: (index) => {
        const q = draftSubject.questions[index];
        editingIndex = index; // ZAPAMIĘTUJEMY KTÓRE PYTANIE EDYTUJEMY
        
        document.getElementById('q-text').value = q.text;
        const answersWrap = document.getElementById('answers-wrap');
        answersWrap.innerHTML = '';
        q.answers.forEach((ans, i) => Controller.addAnswerField(ans, q.correct.includes(i)));
        
        // NIE USUWAMY PYTANIA Z LISTY, TYLKO WCZYTUJEMY JE DO FORMULARZA
        // Przewiń do góry, żeby użytkownik widział formularz
        document.querySelector('.card').scrollIntoView({behavior: 'smooth'});
    },

    deleteDraftQuestion: (index) => {
        // Jeśli usuwamy pytanie, które akurat edytujemy, resetujemy edycję
        if (editingIndex === index) {
            editingIndex = null;
            document.getElementById('q-text').value = '';
            Controller.initCreator();
        } else if (editingIndex !== null && index < editingIndex) {
            // Jeśli usuwamy pytanie powyżej edytowanego, przesuwamy indeks edycji
            editingIndex--;
        }

        draftSubject.questions.splice(index, 1);
        Controller.updateDraftList();
    },

    saveDatabase: () => {
        const name = document.getElementById('new-subject-name').value;
        if(!name || draftSubject.questions.length === 0) return alert("Podaj nazwę i dodaj pytania!");
        draftSubject.name = name;
        if (!draftSubject.id) draftSubject.id = "custom_" + Date.now();
        saveNewSubject(draftSubject);
        alert("Zapisano!");
        Controller.goHome();
    },

    downloadJSON: () => {
        const name = document.getElementById('new-subject-name').value || "BezNazwy";
        if(draftSubject.questions.length === 0) return alert("Brak pytań!");
        draftSubject.name = name;
        const blob = new Blob([JSON.stringify(draftSubject)], {type: "application/json"});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `${name}.json`; a.click();
    },

    loadDraftFromFile: (input) => {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const json = JSON.parse(e.target.result);
                if (json.questions) {
                    json.questions.forEach(q => {
                        if (typeof q.correct === 'number') q.correct = [q.correct];
                        if (!q.correct) q.correct = [];
                    });
                }
                draftSubject = { name: json.name, questions: json.questions, id: null };
                document.getElementById('new-subject-name').value = json.name;
                editingIndex = null; // Resetujemy index
                Controller.updateDraftList();
                input.value = ''; 
                alert(`Wczytano bazę: ${json.name}`);
            } catch (err) { 
                console.error(err); 
                alert("Błąd pliku! (Sprawdź konsolę F12 po szczegóły)"); 
            }
        };
        reader.readAsText(file);
    },

    handleFileImport: (input) => {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const json = JSON.parse(e.target.result);
                json.id = "import_" + Date.now();
                saveNewSubject(json);
                Controller.goHome();
            } catch (err) { alert("Błąd formatu!"); }
        };
        reader.readAsText(file);
    },

    // --- PODGLĄD / START ---

    openSubject: (id) => {
        const subject = getDatabase().find(s => s.id === id);
        if(subject) appContainer.innerHTML = `<button class="theme-toggle-btn" aria-label="Zmień motyw" title="Zmień motyw" onclick="window.app.toggleTheme()">${Controller.getThemeIcon()}</button>` + View.subjectDetails(subject);
    },

    openStudyReview: (id) => {
        const subject = getDatabase().find(s => s.id === id);
        if (!subject) return;
        appContainer.innerHTML = View.studyList(subject);
        window.scrollTo(0, 0);
        Controller.renderMath();
    },

    deleteSubject: (id) => {
        if(confirm("Usunąć bazę?")) { deleteSubjectData(id); Controller.goHome(); }
    },

    startCustomExam: (subjectId) => {
        const input = document.getElementById('exam-count-input');
        if (!input) return;
        
        const count = parseInt(input.value);
        const subject = getDatabase().find(s => s.id === subjectId);
        if (!subject) return;

        if (isNaN(count) || count < 1) return alert("Podaj poprawną liczbę!");
        const finalCount = Math.min(count, subject.questions.length);
        window.app.startQuiz(subjectId, finalCount);
    },

    // --- QUIZ ---

    startQuiz: (subjectId, mode) => {
        const subject = getDatabase().find(s => s.id === subjectId);
        if (!subject) return;

        const mastered = getMasteredIds(subjectId); 
        currentSession = new QuizSession(subjectId, subject.questions, mode, mastered);
        Controller.renderCurrentQuestion();
    },

    renderCurrentQuestion: () => {
        appContainer.innerHTML = View.question(currentSession);
        Controller.renderMath();
        questionStartedAt = performance.now();
    },

    renderResults: () => {
        appContainer.innerHTML = `<button class="theme-toggle-btn" aria-label="Zmień motyw" title="Zmień motyw" onclick="window.app.toggleTheme()">${Controller.getThemeIcon()}</button>` + View.results(currentSession);
        Controller.renderMath();
        window.scrollTo(0, 0);
    },

    restartQuiz: () => {
        if (!currentSession) return;
        currentSession.score = 0;
        currentSession.currentIndex = 0;
        currentSession.history = [];
        Controller.renderCurrentQuestion();
    },

    repeatWrong: () => {
        if (!currentSession || currentSession.currentIndex < currentSession.questions.length) return;

        const wrongQuestions = currentSession.history
            .filter(entry => !entry.isCorrect)
            .map(entry => entry.question);
        if (wrongQuestions.length === 0) return;

        currentSession = new QuizSession(currentSession.subjectId, wrongQuestions, 'all');
        Controller.renderCurrentQuestion();
        window.scrollTo(0, 0);
    },

    updateAnswerSelection: () => {
        document.getElementById('submit-answer-btn').disabled =
            !document.querySelector('.quiz-check:checked');
    },

    // NOWA FUNKCJA DO OBSŁUGI PRZYCISKU WYNIKÓW
 toggleResultsView: () => {
        const list = document.getElementById('results-list');
        const btn = document.getElementById('toggle-results-btn');
        
        if (list.classList.contains('hide-correct')) {
            list.classList.remove('hide-correct');
            btn.textContent = "Ukryj poprawne odpowiedzi";
            btn.style.background = "#f1c40f"; // żółty
            btn.style.color = "#333";
        } else {
            list.classList.add('hide-correct');
            btn.textContent = "Pokaż wszystkie odpowiedzi";
            btn.style.background = "#3498db"; // niebieski
            btn.style.color = "white";
        }
    },

    renderMath: () => {
        if (typeof renderMathInElement === 'function') {
            renderMathInElement(appContainer, {
                delimiters: [
                    {left: '$$', right: '$$', display: true},
                    {left: '$', right: '$', display: false}
                ],
                throwOnError: false
            });
        }
    },

    toggleGuessedOnlyView: () => {
        const list = document.getElementById('results-list');
        const btn = document.getElementById('toggle-guessed-btn');
        
        if (list.classList.contains('show-only-guessed')) {
            list.classList.remove('show-only-guessed');
            btn.textContent = "Pokaż tylko strzały";
            btn.style.background = "#e67e22"; // pomarańczowy
        } else {
            list.classList.add('show-only-guessed');
            btn.textContent = "Pokaż wszystkie pytania";
            btn.style.background = "#3498db"; // niebieski
        }
    },

    handleAnswer: () => {
        const submitBtn = document.getElementById('submit-answer-btn');
        if (!submitBtn || submitBtn.disabled) return;

        const guessedCheck = document.getElementById('guessed-check');
        const entry = currentSession.history[currentSession.currentIndex];
        if (entry) {
            entry.isGuessed = guessedCheck.checked;
            if (entry.isCorrect && !entry.isGuessed) {
                markAsMastered(currentSession.subjectId, entry.question.id);
            }
            if (currentSession.next()) {
                Controller.renderCurrentQuestion();
                document.getElementById('question-title').focus();
                window.scrollTo(0, 0);
            } else {
                Controller.renderResults();
                document.getElementById('results-title').focus();
            }
            return;
        }

        const answers = Array.from(document.querySelectorAll('.quiz-check'));
        const selected = answers.filter(answer => answer.checked).map(answer => Number(answer.value));
        if (selected.length === 0) return;

        const timeMs = performance.now() - questionStartedAt;
        const isCorrect = currentSession.submitAnswer(selected, guessedCheck.checked, timeMs);
        const isExamMode = typeof currentSession.mode === 'number';
        const question = currentSession.getCurrentQuestion();

        answers.forEach((answer, index) => {
            answer.disabled = true;
            if (isExamMode) return;

            const row = answer.parentElement;
            const isCorrectChoice = question.correct.includes(index);
            row.classList.toggle('btn-correct', isCorrectChoice);
            row.classList.toggle('btn-wrong', answer.checked && !isCorrectChoice);
            row.classList.toggle('answer-celebrate', isCorrect && isCorrectChoice);
        });

        if (!isExamMode) {
            document.getElementById('quiz-points').textContent = `Punkty: ${currentSession.score}`;
        }
        document.getElementById('answer-feedback').textContent = isExamMode
            ? 'Odpowiedź zapisana.'
            : isCorrect ? 'Dobra odpowiedź!' : 'Błędna odpowiedź.';
        submitBtn.textContent = currentSession.currentIndex + 1 < currentSession.questions.length
            ? 'Następne pytanie'
            : 'Zobacz wyniki';
        guessedCheck.focus({ preventScroll: true });
    },
};

window.app = Controller;
Controller.init();
