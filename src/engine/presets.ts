export interface AssemblyPreset {
  id: string;
  name: string;
  filename: string;
  description: string;
  code: string;
}

export const SMART_PARKING_ASM = `; ======================================================================
; SMART PARKING SYSTEM - INTEL 8086 ASSEMBLY
; Park86 Studio Open-Source Hardware Co-Simulator
; Compatible with Virtual 8086 CPU & Windows emu8086.exe
; ======================================================================
#start=traffic_lights.exe#
#start=stepper_motor.exe#
#start=thermometer.exe#
#start=led_display.exe#

ORG 100h
JMP START

; --- Data Segment (COM layout for 100% emu8086 compatibility) ---
MSG_WELCOME DB 'PARK86 BIOS READY: 8 BAYS AVAILABLE', 0Dh, 0Ah, '$'
MSG_ENTRY   DB 'GATE OPEN -> CAR ENTERED', 0Dh, 0Ah, '$'
MSG_EXIT    DB 'GATE OPEN <- CAR EXITED', 0Dh, 0Ah, '$'
MSG_FULL    DB 'ALERT: PARKING FULL - GATE LOCKED', 0Dh, 0Ah, '$'
MSG_HEAT    DB 'THERMAL ALERT: EXHAUST FAN ACTIVE', 0Dh, 0Ah, '$'
MSG_EMERG   DB 'EMERGENCY OVERRIDE: GATE FORCED OPEN', 0Dh, 0Ah, '$'

MAX_SPOTS   EQU 8
TEMP_LIMIT  EQU 40

START:
    MOV SI, MAX_SPOTS      ; SI holds current free spots (0..8)
    MOV DI, MAX_SPOTS      ; DI caches last displayed spots on Port C7h
    MOV BL, 00000001b      ; Initial Stepper Motor coil phase (Coil A)
    MOV BH, 00h            ; BH caches last Status/Fan byte on Port 82h
    MOV AL, 0
    OUT 131, AL            ; Clear any stale Dashboard pulse (Port 83h)
    OUT 127, AL            ; Ensure Thermometer Heater stays OFF (Port 7Fh)
    OUT 130, AL            ; Initialize Status/Fan register (Port 82h)
    MOV AX, SI
    OUT 199, AX            ; Display 8 on 7-Segment (Port C7h)
    MOV AL, 00000100b      ; Green Light (Port 04h)
    OUT 4, AL
    LEA DX, MSG_WELCOME
    MOV AH, 09h
    INT 21h                ; Print boot banner to DOS Console

MAIN_LOOP:
    ; --- 1. Poll Two-Way Dashboard Inputs FIRST (Port 83h) for instant response ---
    IN  AL, 131
    TEST AL, 01h           ; Bit0 = Car Entry?
    JNZ DO_CAR_ENTRY
    TEST AL, 02h           ; Bit1 = Car Exit?
    JNZ DO_CAR_EXIT
    TEST AL, 04h           ; Bit2 = Emergency Override?
    JNZ DO_EMERGENCY

    ; --- 2. Read Thermometer (Port 7Dh) & Compute Desired Status ---
    IN  AL, 125
    CMP AL, TEMP_LIMIT
    JGE HEAT_DETECTED
    MOV DL, 00h            ; Fan OFF, Heat Alert OFF
    JMP CHECK_CAPACITY

HEAT_DETECTED:
    MOV DL, 03h            ; Bit0=Fan ON, Bit1=Heat Alert

CHECK_CAPACITY:
    CMP SI, 0
    JNE CHECK_DIRTY
    OR  DL, 04h            ; Bit2=FULL Banner

CHECK_DIRTY:
    ; Write OUT ports ONLY when state changes (lock-free & 10x faster in emu8086)
    CMP DL, BH
    JE  CHECK_SEG_DIRTY
    MOV BH, DL
    MOV AL, DL
    OUT 130, AL            ; Send Status/Fan byte to Dashboard (Port 82h)
    TEST DL, 04h
    JNZ SET_RED_LIGHT
    MOV AL, 00000100b      ; Green Light (Open)
    OUT 4, AL
    JMP CHECK_SEG_DIRTY

SET_RED_LIGHT:
    MOV AL, 00000001b      ; Red Light (Full)
    OUT 4, AL

CHECK_SEG_DIRTY:
    CMP SI, DI
    JE  MAIN_LOOP
    MOV DI, SI
    MOV AX, SI
    OUT 199, AX            ; Update 7-Segment Free Counter (Port C7h)
    JMP MAIN_LOOP

DO_CAR_ENTRY:
    MOV AL, 0
    OUT 131, AL            ; Acknowledge Port 83h immediately
    CMP SI, 0
    JE  REFUSE_FULL        ; Refuse entry if garage is full
    DEC SI
    MOV DI, SI
    MOV AX, SI
    OUT 199, AX            ; Instant 7-Segment update
    CMP SI, 0
    JNE ENTRY_LOG
    MOV AL, 00000001b      ; Instant Red Light when last bay fills
    OUT 4, AL
ENTRY_LOG:
    MOV BH, 0FFh           ; Force Status register sync
    LEA DX, MSG_ENTRY
    MOV AH, 09h
    INT 21h
    CALL ACTUATE_GATE
    JMP MAIN_LOOP

REFUSE_FULL:
    MOV BH, 0FFh
    LEA DX, MSG_FULL
    MOV AH, 09h
    INT 21h
    JMP MAIN_LOOP

DO_CAR_EXIT:
    MOV AL, 0
    OUT 131, AL            ; Acknowledge Port 83h immediately
    CMP SI, MAX_SPOTS
    JGE MAIN_LOOP
    INC SI
    MOV DI, SI
    MOV AX, SI
    OUT 199, AX            ; Instant 7-Segment update
    MOV AL, 00000100b      ; Instant Green Light on exit
    OUT 4, AL
    MOV BH, 0FFh           ; Force Status register sync
    LEA DX, MSG_EXIT
    MOV AH, 09h
    INT 21h
    CALL ACTUATE_GATE
    JMP MAIN_LOOP

DO_EMERGENCY:
    MOV AL, 0
    OUT 131, AL            ; Acknowledge Port 83h immediately
    MOV AL, 00000010b      ; Yellow Alert Light
    OUT 4, AL
    MOV AL, BH
    AND AL, 07h
    OR  AL, 08h            ; Bit3=Emergency Active
    OUT 130, AL
    MOV BH, AL
    LEA DX, MSG_EMERG
    MOV AH, 09h
    INT 21h
    CALL ACTUATE_GATE
    JMP MAIN_LOOP

; --- Subroutine: Rotate Stepper Motor (Port 07h) using Stack & ROL ---
ACTUATE_GATE PROC
    PUSH CX
    MOV CX, 4
GATE_STEP:
    MOV AL, BL
    OUT 7, AL              ; Drive Stepper Motor coil phase
    ROL BL, 1              ; Rotate coil phase left (A->B->C->D)
    AND BL, 0Fh            ; Keep lower 4 coil bits
    JNZ PHASE_OK
    MOV BL, 01h            ; Wrap back to Coil A
PHASE_OK:
    LOOP GATE_STEP
    POP CX
    RET
ACTUATE_GATE ENDP

END START
`;

export const STEPPER_TEST_ASM = `; ======================================================================
; STEPPER MOTOR GATE TEST — Port 07h (ROL Coil Sequencer)
; Demonstrates PUSH/POP, LOOP, and Bit Rotation (ROL)
; ======================================================================
#start=stepper_motor.exe#
#start=led_display.exe#

ORG 100h
JMP START

MSG_STEP DB 'STEPPER GATE DIAGNOSTIC: ROTATING COILS A->B->C->D$'

START:
    LEA DX, MSG_STEP
    MOV AH, 09h
    INT 21h
    MOV BL, 00000001b      ; Start at Coil A
    MOV SI, 0              ; Step count

STEP_LOOP:
    MOV CX, 4
CYCLE_COILS:
    MOV AL, BL
    OUT 7, AL              ; Energize Stepper Coil (Port 07h)
    INC SI
    MOV AX, SI
    OUT 199, AX            ; Show step counter on 7-Segment
    ROL BL, 1              ; Rotate bit left
    AND BL, 0Fh
    JNZ NEXT_STEP
    MOV BL, 01h
NEXT_STEP:
    LOOP CYCLE_COILS
    JMP STEP_LOOP

END START
`;

export const THERMAL_FAN_ASM = `; ======================================================================
; THERMAL VENTILATION CONTROLLER — Port 7Dh -> Port 82h
; Reads ambient garage temperature; activates exhaust fan at >= 40 C
; ======================================================================
#start=thermometer.exe#
#start=traffic_lights.exe#
#start=led_display.exe#

ORG 100h
JMP START

MSG_THERM DB 'THERMAL MONITOR ACTIVE (THRESHOLD = 40 C)$'
TEMP_LIMIT EQU 40

START:
    LEA DX, MSG_THERM
    MOV AH, 09h
    INT 21h
    MOV AL, 0
    OUT 127, AL            ; Keep heater OFF (Port 7Fh)

MONITOR:
    IN  AL, 125            ; Read signed temperature from Port 7Dh
    MOV AH, 0
    OUT 199, AX            ; Mirror temperature on 7-Segment
    CMP AL, TEMP_LIMIT
    JGE FAN_ON

FAN_OFF:
    MOV AL, 00h            ; Fan OFF, Alert OFF
    OUT 130, AL
    MOV AL, 00000100b      ; Green LED
    OUT 4, AL
    JMP MONITOR

FAN_ON:
    MOV AL, 03h            ; Bit0=Exhaust Fan ON, Bit1=Heat Alert
    OUT 130, AL
    MOV AL, 00000010b      ; Yellow Warning LED
    OUT 4, AL
    JMP MONITOR

END START
`;

export const ASSEMBLY_PRESETS: AssemblyPreset[] = [
  {
    id: 'smart_parking',
    name: 'smart_parking.asm',
    filename: 'smart_parking.asm',
    description: 'Full Smart Parking BIOS: 8 Bays, Stepper Gate, Thermal Fan & Emergency',
    code: SMART_PARKING_ASM,
  },
  {
    id: 'stepper_test',
    name: 'stepper_test.asm',
    filename: 'stepper_test.asm',
    description: 'Isolated Stepper Motor Coil Rotator (Port 07h + 7-Segment Counter)',
    code: STEPPER_TEST_ASM,
  },
  {
    id: 'thermal_fan',
    name: 'thermal_fan.asm',
    filename: 'thermal_fan.asm',
    description: 'Closed-Loop Thermal Fan Controller (Port 7Dh -> Port 82h)',
    code: THERMAL_FAN_ASM,
  },
];

