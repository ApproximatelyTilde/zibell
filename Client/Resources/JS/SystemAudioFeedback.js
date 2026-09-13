export const SystemAudioFeedback = {
    AudioContextInstance: null,
    FloppySeekIntervalID: null,
    Initialize() {
        window.SystemAudioFeedback = this;
        document.addEventListener("pointerdown", (EventObject) => {
            const EventTarget = EventObject.target;
            if ((!(EventTarget instanceof Element)) || (!EventTarget.closest(".Button, .LauncherItemButton, .DesktopMenuItemButton"))) {
                return;
            }
            this.PlayMechanicalClick();
        });
    },
    GetAudioContext() {
        if (!this.AudioContextInstance) {
            const AudioContextConstructor = window.AudioContext ?? window.webkitAudioContext;
            if (AudioContextConstructor) {
                this.AudioContextInstance = new AudioContextConstructor();
            }
        }
        if ((this.AudioContextInstance) && (this.AudioContextInstance.state === "suspended")) {
            void this.AudioContextInstance.resume();
        }
        return this.AudioContextInstance;
    },
    PlaySystemBell(Frequency = 800, Duration = 0.15) {
        const AudioContextInstance = this.GetAudioContext();
        if (!AudioContextInstance) {
            return;
        }
        const CurrentTime = AudioContextInstance.currentTime;
        const OscillatorNodeInstance = AudioContextInstance.createOscillator();
        const GainNodeInstance = AudioContextInstance.createGain();
        OscillatorNodeInstance.type = "square";
        OscillatorNodeInstance.frequency.setValueAtTime(Frequency, CurrentTime);
        GainNodeInstance.gain.setValueAtTime(0.2, CurrentTime);
        GainNodeInstance.gain.exponentialRampToValueAtTime(0.001, (CurrentTime + Duration));
        OscillatorNodeInstance.connect(GainNodeInstance);
        GainNodeInstance.connect(AudioContextInstance.destination);
        OscillatorNodeInstance.start(CurrentTime);
        OscillatorNodeInstance.stop(CurrentTime + Duration);
    },
    PlayMechanicalClick() {
        const AudioContextInstance = this.GetAudioContext();
        if (!AudioContextInstance) {
            return;
        }
        const CurrentTime = AudioContextInstance.currentTime;
        const ClickDuration = 0.012;
        const OscillatorNodeInstance = AudioContextInstance.createOscillator();
        const GainNodeInstance = AudioContextInstance.createGain();
        OscillatorNodeInstance.type = "square";
        OscillatorNodeInstance.frequency.setValueAtTime(1400, CurrentTime);
        OscillatorNodeInstance.frequency.exponentialRampToValueAtTime(300, (CurrentTime + ClickDuration));
        GainNodeInstance.gain.setValueAtTime(0.12, CurrentTime);
        GainNodeInstance.gain.exponentialRampToValueAtTime(0.001, (CurrentTime + ClickDuration));
        OscillatorNodeInstance.connect(GainNodeInstance);
        GainNodeInstance.connect(AudioContextInstance.destination);
        OscillatorNodeInstance.start(CurrentTime);
        OscillatorNodeInstance.stop(CurrentTime + ClickDuration);
    },
    PlayFloppySeek() {
        if (this.FloppySeekIntervalID !== null) {
            return;
        }
        const StepFrequencies = [90, 110, 130, 150, 170];
        const ExecuteStepPulse = () => {
            const AudioContextInstance = this.GetAudioContext();
            if (!AudioContextInstance) {
                return;
            }
            const CurrentTime = AudioContextInstance.currentTime;
            const PulseDuration = 0.02;
            const SelectedFrequency = StepFrequencies[Math.floor(Math.random() * StepFrequencies.length)] ?? 110;
            const OscillatorNodeInstance = AudioContextInstance.createOscillator();
            const GainNodeInstance = AudioContextInstance.createGain();
            OscillatorNodeInstance.type = "square";
            OscillatorNodeInstance.frequency.setValueAtTime(SelectedFrequency, CurrentTime);
            GainNodeInstance.gain.setValueAtTime(0.08, CurrentTime);
            GainNodeInstance.gain.exponentialRampToValueAtTime(0.001, (CurrentTime + PulseDuration));
            OscillatorNodeInstance.connect(GainNodeInstance);
            GainNodeInstance.connect(AudioContextInstance.destination);
            OscillatorNodeInstance.start(CurrentTime);
            OscillatorNodeInstance.stop(CurrentTime + PulseDuration);
        };
        ExecuteStepPulse();
        this.FloppySeekIntervalID = window.setInterval(ExecuteStepPulse, 70);
    },
    StopFloppySeek() {
        if (this.FloppySeekIntervalID !== null) {
            window.clearInterval(this.FloppySeekIntervalID);
            this.FloppySeekIntervalID = null;
        }
    }
};
document.addEventListener("DOMContentLoaded", () => {
    SystemAudioFeedback.Initialize();
});
//# sourceMappingURL=SystemAudioFeedback.js.map