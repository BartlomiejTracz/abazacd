function shuffleArray(array) {
    let shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

export class QuizSession {
    constructor(subjectId, allQuestions, mode = 40, masteredIds = []) {
        this.subjectId = subjectId;
        this.mode = mode;

        // Usuwamy ewentualne duplikaty z bazy po ID
        const uniquePool = Array.from(new Map(allQuestions.map(q => [q.id, q])).values());

        let selectedQuestions = uniquePool;
        if (mode !== 'all') {
            const count = typeof mode === 'number' ? mode : 40;
            
            // Logika unikania powtórek: dzielimy na nowe i opanowane
            const unmastered = uniquePool.filter(q => !masteredIds.includes(q.id));
            const mastered = uniquePool.filter(q => masteredIds.includes(q.id));

            // Łączymy: najpierw przetasowane nowe, potem przetasowane stare
            const combinedPool = [...shuffleArray(unmastered), ...shuffleArray(mastered)];
            selectedQuestions = combinedPool.slice(0, count);
        }

        this.questions = selectedQuestions.map(q => this._scrambleAnswers(q));
        this.restart();
    }

    restart() {
        this.score = 0;
        this.currentIndex = 0;
        this.history = [];
        if (this.mode === 'all') this.questions = shuffleArray(this.questions);
    }

    _scrambleAnswers(originalQuestion) {
        const correctIndices = Array.isArray(originalQuestion.correct) 
            ? originalQuestion.correct 
            : [originalQuestion.correct];

        const answersWithMeta = originalQuestion.answers.map((ans, index) => ({
            text: ans,
            isCorrect: correctIndices.includes(index)
        }));

        const shuffledAnswers = shuffleArray(answersWithMeta);
        const newCorrectIndices = shuffledAnswers
            .map((item, idx) => item.isCorrect ? idx : null)
            .filter(idx => idx !== null);

        return {
            ...originalQuestion,
            answers: shuffledAnswers.map(item => item.text),
            correct: newCorrectIndices
        };
    }

    getCurrentQuestion() { return this.questions[this.currentIndex]; }

    submitAnswer(selectedIndices, isGuessed = false, timeMs = 0) {
        const q = this.getCurrentQuestion();
        const isCorrect = selectedIndices.length === q.correct.length && 
                          selectedIndices.every(idx => q.correct.includes(idx));

        if (isCorrect) this.score++;
        
        this.history.push({ question: q, userSelected: selectedIndices, isCorrect, isGuessed, timeMs });
        
        return isCorrect;
    }

    next() {
        this.currentIndex++;
        return this.currentIndex < this.questions.length;
    }
}
