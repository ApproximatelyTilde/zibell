export class WorkstationTilt extends VanillaTilt {
    IsMotionDisabled;
    CurrentPanX;
    CurrentPanY;
    CurrentTiltX;
    CurrentTiltY;
    TargetPanX;
    TargetPanY;
    TargetTiltX;
    TargetTiltY;
    AnimationFrameID;
    MaximumPanPixelsX;
    MaximumPanPixelsY;
    SmoothingFactor;
    DisabledSmoothingFactor;
    OnWindowBlurBind;
    OnWindowFocusBind;
    constructor(Element, Settings) {
        super(Element, Settings);
        this.IsMotionDisabled = false;
        this.CurrentPanX = 0.0;
        this.CurrentPanY = 0.0;
        this.CurrentTiltX = 0.0;
        this.CurrentTiltY = 0.0;
        this.TargetPanX = 0.0;
        this.TargetPanY = 0.0;
        this.TargetTiltX = 0.0;
        this.TargetTiltY = 0.0;
        this.AnimationFrameID = null;
        this.MaximumPanPixelsX = 42.0;
        this.MaximumPanPixelsY = 28.0;
        this.SmoothingFactor = 0.08;
        this.DisabledSmoothingFactor = 0.14;
        this.BindWindowFocusListeners();
        this.StartAnimationLoop();
    }
    BindWindowFocusListeners() {
        this.OnWindowBlurBind = this.OnFocusLost.bind(this);
        this.OnWindowFocusBind = this.OnFocusGained.bind(this);
        window.addEventListener("blur", this.OnWindowBlurBind);
        window.addEventListener("focus", this.OnWindowFocusBind);
        document.addEventListener("mouseleave", this.OnWindowBlurBind);
    }
    OnFocusLost() {
        SystemDebugger.Log("DEBUG", "Workstation Tilt Target Reset: Focus Lost");
        this.TargetPanX = 0.0;
        this.TargetPanY = 0.0;
        this.TargetTiltX = 0.0;
        this.TargetTiltY = 0.0;
    }
    OnFocusGained() {
        SystemDebugger.Log("DEBUG", "Workstation Tilt Target Reset: Focus Gained");
        this.TargetPanX = 0.0;
        this.TargetPanY = 0.0;
        this.TargetTiltX = 0.0;
        this.TargetTiltY = 0.0;
    }
    setTransition() {
        this.element.style.transition = "";
    }
    update() {
    }
    onMouseMove(EventObject) {
        if (this.IsMotionDisabled) {
            return;
        }
        this.event = EventObject;
        this.CalculateTargetValues();
    }
    onMouseEnter(EventObject) {
        if (this.IsMotionDisabled) {
            return;
        }
        this.updateElementPosition();
        this.event = EventObject;
        this.CalculateTargetValues();
    }
    onMouseLeave() {
        this.OnFocusLost();
    }
    onDeviceOrientation(EventObject) {
        if (this.IsMotionDisabled) {
            return;
        }
        super.onDeviceOrientation(EventObject);
        this.CalculateTargetValues();
    }
    CalculateTargetValues() {
        if (!this.event) {
            return;
        }
        const Values = this.getValues();
        const PercentageX = Values.percentageX;
        const PercentageY = Values.percentageY;
        const OffsetX = (PercentageX - 50.0) / 50.0;
        const OffsetY = (PercentageY - 50.0) / 50.0;
        this.TargetPanX = -(OffsetX * this.MaximumPanPixelsX);
        this.TargetPanY = -(OffsetY * this.MaximumPanPixelsY);
        this.TargetTiltX = parseFloat(Values.tiltX);
        this.TargetTiltY = parseFloat(Values.tiltY);
    }
    StartAnimationLoop() {
        const RenderStep = () => {
            this.InterpolateMotion();
            this.AnimationFrameID = window.requestAnimationFrame(RenderStep);
        };
        this.AnimationFrameID = window.requestAnimationFrame(RenderStep);
    }
    InterpolateMotion() {
        const Factor = this.IsMotionDisabled ? this.DisabledSmoothingFactor : this.SmoothingFactor;
        const TargetX = this.IsMotionDisabled ? 0.0 : this.TargetPanX;
        const TargetY = this.IsMotionDisabled ? 0.0 : this.TargetPanY;
        const TargetTiltAngleX = this.IsMotionDisabled ? 0.0 : this.TargetTiltX;
        const TargetTiltAngleY = this.IsMotionDisabled ? 0.0 : this.TargetTiltY;
        this.CurrentPanX += (TargetX - this.CurrentPanX) * Factor;
        this.CurrentPanY += (TargetY - this.CurrentPanY) * Factor;
        this.CurrentTiltX += (TargetTiltAngleX - this.CurrentTiltX) * Factor;
        this.CurrentTiltY += (TargetTiltAngleY - this.CurrentTiltY) * Factor;
        if (Math.abs(this.CurrentPanX - TargetX) < 0.02) {
            this.CurrentPanX = TargetX;
        }
        if (Math.abs(this.CurrentPanY - TargetY) < 0.02) {
            this.CurrentPanY = TargetY;
        }
        if (Math.abs(this.CurrentTiltX - TargetTiltAngleX) < 0.02) {
            this.CurrentTiltX = TargetTiltAngleX;
        }
        if (Math.abs(this.CurrentTiltY - TargetTiltAngleY) < 0.02) {
            this.CurrentTiltY = TargetTiltAngleY;
        }
        if (this.IsMotionDisabled && (this.CurrentPanX === 0.0) && (this.CurrentPanY === 0.0) && (this.CurrentTiltX === 0.0) && (this.CurrentTiltY === 0.0)) {
            if (this.element.style.transform !== "") {
                this.element.style.transform = "";
            }
            return;
        }
        const RoundedPanX = this.CurrentPanX.toFixed(2);
        const RoundedPanY = this.CurrentPanY.toFixed(2);
        const RoundedTiltX = this.CurrentTiltX.toFixed(2);
        const RoundedTiltY = this.CurrentTiltY.toFixed(2);
        const Perspective = this.settings.perspective ?? 1400;
        const ScaleValue = this.settings.scale ?? 1;
        this.element.style.transform = `perspective(${Perspective}px) translate3d(${RoundedPanX}px, ${RoundedPanY}px, 0px) rotateX(${RoundedTiltY}deg) rotateY(${RoundedTiltX}deg) scale3d(${ScaleValue}, ${ScaleValue}, ${ScaleValue})`;
    }
    DisableMotion() {
        if (!this.IsMotionDisabled) {
            this.IsMotionDisabled = true;
            this.TargetPanX = 0.0;
            this.TargetPanY = 0.0;
            this.TargetTiltX = 0.0;
            this.TargetTiltY = 0.0;
            SystemDebugger.Log("DEBUG", `Workstation Tilt Disabled: PanX=${this.CurrentPanX.toFixed(1)}, TiltX=${this.CurrentTiltX.toFixed(1)}`);
        }
    }
    EnableMotion() {
        if (this.IsMotionDisabled) {
            this.IsMotionDisabled = false;
            this.TargetPanX = 0.0;
            this.TargetPanY = 0.0;
            this.TargetTiltX = 0.0;
            this.TargetTiltY = 0.0;
            SystemDebugger.Log("DEBUG", "Workstation Tilt Enabled");
        }
    }
    destroy() {
        if (this.AnimationFrameID !== null) {
            window.cancelAnimationFrame(this.AnimationFrameID);
        }
        window.removeEventListener("blur", this.OnWindowBlurBind);
        window.removeEventListener("focus", this.OnWindowFocusBind);
        document.removeEventListener("mouseleave", this.OnWindowBlurBind);
        super.destroy();
    }
}
export const WorkstationMotion = {
    TiltInstance: null,
    Initialize() {
        const MotionStageElement = document.getElementById("WorkstationMotionStage");
        if (!MotionStageElement) {
            return;
        }
        const Configuration = {
            reverse: true,
            max: 1.5,
            perspective: 1400,
            speed: 800,
            easing: "cubic-bezier(0.03, 0.98, 0.52, 0.99)",
            "full-page-listening": true,
            reset: false
        };
        const Instance = new WorkstationTilt(MotionStageElement, Configuration);
        this.TiltInstance = Instance;
        if (document.body.classList.contains("ZoomedIn")) {
            Instance.DisableMotion();
        }
        SystemDebugger.Log("DEBUG", "Workstation Tilt Initialized: Stage=\"#WorkstationMotionStage\", Max=1.5deg, Perspective=1400px");
    },
    DisableMotion() {
        if (this.TiltInstance instanceof WorkstationTilt) {
            this.TiltInstance.DisableMotion();
        }
    },
    EnableMotion() {
        if (this.TiltInstance instanceof WorkstationTilt) {
            this.TiltInstance.EnableMotion();
        }
    }
};
window.WorkstationMotion = WorkstationMotion;
//# sourceMappingURL=WorkstationTiltManager.js.map