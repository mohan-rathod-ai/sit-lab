const fs = require('fs');
const path = require('path');

const OCR_TEXT = `
==Start of OCR for page 1==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: III SEMESTER ‘A’ Section LECTURE HALL NO: CSL-001
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY OS COA COA Lab (A1)/USP Lab (A2) Java SP (T) Dip MAT
TUESDAY COA Lab (A2)/USP Lab (A1) DS Java (SH) SP (T) OS (SH) Dip MAT
WEDNESDAY COA SP COA (SH) Java Lab (A1)/DS Lab (A2) Dip MAT
THURSDAY OS DS SP Java Java Lab (A2)/DS Lab (A1) DS (SH)
FRIDAY DS Java OS Community Project
SATURDAY C++ Lab (A1& A2) SP COA
SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching hours/week
Faculty in charge Venue
L T/P/SH
1 P3MAT1 Statistics and Probability 3 2 Dr. P Usha
2 P3CS2 Operating Systems 3 1 Ms. Nidhi L G
3 P3CSI1 Computer Organization and Architecture(I) 3 1+2 Dr. Y S Nijagunarya Shakunthala Devi Laboratory
4 P3CS3 Data Structures and Applications 3 1 Dr. Sheela S E-Learning Laboratory 5 P3CSL1 Data Structures and Applications Laboratory 0 2
6 P3CS1 Object Oriented Programing with Java 3 1+2 Ms. Shwetha A N RCC Laboratory
9 P3CSA1 Unix System Programming 2 RCC Laboratory
10 P3MATDIP Foundations of Engg. Mathematics -1(Dip MAT) 3 Dr. Vanitha G P CSL001
11 SDCCS3 Community Project 2
A1: RCC Laboratory
A2: NANO-1 Classroom
Timetable Coordinators HOD Principal
Dr. Savithramma R M 
Dr. Ashwini B P Dr. R. Sumathi
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 1==
==Start of OCR for page 2==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: III SEMESTER ‘B’ Section LECTURE HALL NO: CSL-104
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY C++Lab (B1& B2) SP COA Lab (B2)/ USP Lab (B1) Dip MAT
TUESDAY Community Project COA Lab (B1)/ USP Lab (B2) DS Java (SH) Dip MAT
WEDNESDAY COA DS Java COA SP OS(SH) Dip MAT
THURSDAY Java DS OS COA SP (T)
FRIDAY DS Lab (B1)/Java Lab (B2) SP OS COA(SH) DS(SH) SP (T)
SATURDAY Java OS DS Lab (B2)/Java Lab (B1)
*SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching 
hours/week Faculty in charge Venue
L T/P/SH
1 P3MAT1 Statistics and Probability 3 2 Dr. N G Siddagangamma
2 P3CS2 Operating Systems 3 1 Dr. R M Savithramma
3 P3CSI1 Computer Organization and Architecture(I) 3 1+2 Mr. S K Shashank Shakunthala Devi Laboratory
4 P3CS3 Data Structures and Applications 3 1
Dr. Srinivas K E-Learning Laboratory 5 P3CSL1 Data Structures and Applications Laboratory 0 2
6 P3CS1 Object Oriented Programing with Java 3 1+2 Mr. J Kumaraswamy RCC Laboratory
9 P3CSA1 Unix System Programming 2 RCC Laboratory
10 P3MATDIP Foundations of Engg. Mathematics -1(Dip MAT) 3 Dr. Vanitha G P CSL001
11 SDCCS3 Community Project 2
B1: CSL 103 Classroom
B2: E-learning Laboratory
Timetable Coordinators HOD Principal
Dr. Savithramma R M 
Dr. Ashwini B P Dr. R. Sumathi
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 2==
==Start of OCR for page 3==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: III SEMESTER ‘C’ Section LECTURE HALL NO: CSL-003
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY DS Java SP COA (SH OS (SH) Dip MAT
TUESDAY COA Java DS OS SP (T) COA Dip MAT
WEDNESDAY DS Lab (C1)/Java (C2) OS COA Community Project Dip MAT
THURSDAY C++ Lab (C1 & C2) DS Lab (C2) / Java (C1) OS SP (T) Java (SH)
FRIDAY DS SP COA Java COA Lab (C2)/ USP (C1)
SATURDAY DS SP COA Lab (C1)/USP Lab (C2)
*SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching 
hours/week Faculty in charge Venue
L T/P/SH
1 P3MAT1 Statistics and Probability 3 2 Dr. Hemavathi P
2 P3CS2 Operating Systems 3 1 Dr. K N Shreenath
3 P3CSI1 Computer Organization and Architecture(I) 3 1+2 Mr. K G Manjunath Shakunthala Devi Laboratory
4 P3CS3 Data Structures and Applications 3 1 Mrs. Thejaswini D A E-Learning Laboratory 5 P3CSL1 Data Structures and Applications Laboratory 0 2
6 P3CS1 Object Oriented Programing with Java 3 1+2 Dr. Sowmya M N RCC Laboratory
9 P3CSA1 Unix System Programming 2
C1 - Project Laboratory
C2 – Linux Lab
10 P3MATDIP Foundations of Engg. Mathematics -1(Dip MAT) 3 Dr. Vanitha G P CSL001
11 SDCCS3 Community Project 2
C1: Param Laboratory
C2: NANO-1 Classroom
Timetable Coordinators HOD Principal
Dr. Savithramma R M 
Dr. Ashwini B P Dr. R. Sumathi
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 3==
==Start of OCR for page 4==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: III SEMESTER ‘D’ Section LECTURE HALL NO: CSL-103
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY SP (T) COA Java DS Community Project Dip MAT
TUESDAY COA (CSL 104) OS (CSL 104) C++ Lab (D1 & D2) DS Lab (D1)/Java Lab (D2) Dip MAT
WEDNESDAY SP DS DS Lab (D2)/Java Lab (D1) Java OS (SH) Dip MAT
THURSDAY COA Lab (D1)/USP Lab (D2) COA SP OS DS (SH) COA (SH)
FRIDAY DS COA Lab (D2) / USP lab (D1) SP (T) Java (ST)
SATURDAY SP Java OS
*SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching 
hours/week Faculty in charge Venue
L T/P/SH
1 P3MAT1 Statistics and Probability 3 2 Dr. Vanitha G P
2 P3CS2 Operating Systems 3 1 Dr. Anupama T A
3 P3CSI1 Computer Organization and Architecture(I) 3 1+2 Dr. K R Prasanna Kumar Shakunthala Devi Laboratory
4 P3CS3 Data Structures and Applications 3 1
Dr. Shruthi K E-Learning Laboratory 5 P3CSL1 Data Structures and Applications Laboratory 0 2
6 P3CS1 Object Oriented Programing with Java 3 1+2 Ms. Rajeshwari K R RCC Laboratory
9 P3CSA1 Unix System Programming 2 Project Laboratory
10 P3MATDIP Foundations of Engg. Mathematics -1(Dip MAT) 3 Dr. Vanitha G P CSL001
11 SDCCS3 Community Project 2
D1: CSL 103 Classroom 
D2: E-learning Laboratory
Timetable Coordinators HOD Principal
Dr. Savithramma R M 
Dr. Ashwini B P Dr. R. Sumathi
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 4==
==Start of OCR for page 5==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: III SEMESTER ‘M’ Section LECTURE HALL NO: CSL-002
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY COA OS SP Java Community Project Dip MAT
TUESDAY DS SP OS (SH) DS (SH) COA (SH) SP (T) Dip MAT
WEDNESDAY OS Java COA COA Lab (M1) / USP Lab (M2) Dip MAT
THURSDAY SP OS COA Lab (M2) / USP Lab (M1) DS COA Java
FRIDAY DS DS Lab (M2) / Java (M1) SP (T) Java (SH)
SATURDAY DS Lab (M1) / Java Lab (M2) C++ Lab (M1 & M2)
*SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching 
hours/week Faculty in charge Venue
L T/P/SH
1 P3MAT1 Statistics and Probability 3 1 Dr. S Suresh Kumar 
2 P3CI3 Operating Systems 3 1 Dr. A S Poornima
3 P3CII1 Computer Organization and Architecture(I) 3 1+2 Dr. T C Pramodh Shakunthala Devi Laboratory
4 P3CI2 Data Structures and Applications 3 1 Ms. Rajeshwari K R E-Learning Laboratory 5 P3CIL1 Data Structures and Applications Laboratory 0 2
6 P3CI1 Object Oriented Programing with Java 3 1+2 Mr. M S Suprith RCC Laboratory
9 P3CIA4 Unix System Programming 2 Project Laboratory
10 P3MATDIP Foundations of Engg. Mathematics -1(Dip MAT) 3 Dr. Vanitha G P CSL001
11 SDCCS3 Community Project 2
M1: NANO-2 Classroom 
M2: CSL-102 Classroom
Timetable Coordinators HOD Principal
Dr. Savithramma R M 
Dr. Ashwini B P Dr. R. Sumathi
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 5==
==Start of OCR for page 6==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: V SEMESTER ‘A’ Section LECTURE HALL NO: CSL-101
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY AI&ML DSP Lab (A2)/DBMS Lab (A1) RM&IPR(SH) EV DBMS(SH)
TUESDAY SQL Lab (A1&A2) RM&IPR PE SPM
WEDNESDAY DBMS SPM AI&ML EV DBMS Lab (A2)/AI&ML Lab (A1)
THURSDAY RM&IPR PE DBMS
FRIDAY DSP Lab (A1)/AI&ML Lab (A2) RM&IPR SPM PE AI&ML(SH)
SATURDAY DBMS AI&ML SPM(SH)
SH-Study Hour
Sl.
No.
Subject
Code Subject Name Teaching hours/week Faculty in charge Venue
L T/P/SH
1 S5CCS02 Software Engineering and Project Management 3 1 Ms. Yamuna H
2 S5CCSI01 Database Management System(I) 3 1+2 Dr. K G Manjunatha Abdul Kalam Laboratory
3 S5CSI01 Artificial Intelligence and Machine Learning(I) 3 1+2 Dr. M B Nirmala Linux Laboratory
4 S5CSL01 Data Science with Python Lab 2 Project Laboratory
5 S5CSPE01 PE-Compiler Design 3 0 Mr. A V Krishna Mohan Nano-02
6 S5CSPE02 PE-Software Testing 3 0 Dr. T M Kirankumar CSL101
7 S5CSPE03 PE-Computer Graphics & Image Processing 3 0 Ms. Shwetha A N Nano-03
8 S5CSPE04 PE-Advanced Computer Architecture & Parallel 
Processing 3 0 Dr. H D Kallinatha 
TUE: CSL-103
THU: CSL-003
FRI: CSL-001
9 SHS04 Research Methodology and IPR 3 1 Dr. M G Gautham
10 SHS05 Environmental Studies 2 0 Dr. Anupama C
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 6==
==Start of OCR for page 7==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: V SEMESTER ‘B’ Section LECTURE HALL NO: Nano-02
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY DSP Lab (B2)/ AI&ML Lab (B1) AI&ML RM&IPR
TUESDAY DBMS Lab (B1)/AI&ML Lab (B2) DBMS AI&ML PE SPM
WEDNESDAY SQL Lab (B1&B2) SPM RM&IPR SPM (SH) DBMS(SH)
THURSDAY DBMS RM&IPR PE EV
FRIDAY EV RM&IPR SPM DBMS PE AI&ML
SATURDAY AI&ML (CSL 002) DSP Lab (B1)/DBMS Lab (B2)
SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching hours/week Faculty in charge Venue
L T/P/SH
1 S5CCS02 Software Engineering and Project Management 3 1 Ms. Tejaswini D A
2 S5CCSI01 Database Management System(I) 3 1+2 Dr. Shruthi K Abdul kalam Laboratory
3 S5CSI01 Artificial Intelligence and Machine Learning(I) 3 1+2 Dr. Bhargavi K Linux Laboratory
4 S5CSL01 Data Science with Python Lab 2 Project Laboratory
5 S5CSPE01 Compiler Design 3 0 Mr. A V Krishna Mohan Nano-02
6 S5CSPE02 Software Testing 3 0 Dr. T M Kirankumar CSL101
7 S5CSPE03 Computer Graphics & Image Processing 3 0 Ms. Shwetha A N Nano-03
8 S5CSPE04 Advanced Computer Architecture & Parallel 
Processing 3 0 Dr. H D Kallinatha 
TUE: CSL-103
THU: CSL-003
FRI: CSL-001
9 SHS04 Research Methodology and IPR 3 1 Dr. Nitish
10 SHS05 Environmental Studies 2 0 Dr. Vishal R
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 7==
==Start of OCR for page 8==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: V SEMESTER ‘C’ Section LECTURE HALL NO: Nano-03
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Brea
k
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY AI&ML DBMS DSP Lab (C2)/ AI&ML Lab (C1)
TUESDAY RM&IPR DBMS DSP Lab (C1)/ DBMS Lab (C2) PE SPM (SH)
WEDNESDAY EV SPM SQL Lab (C1&C2) RM&IPR(SH) DBMS(SH) AI&ML(SH)
THURSDAY DBMS Lab (C1)/ AI&ML Lab (C2) PE SPM
FRIDAY RM&IPR EV SPM PE AI&ML
SATURDAY AIML DBMS RM&IPR
SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching hours/week
Faculty in charge Venue
L T/P/SH
1 S5CCS02 Software Engineering and Project Management 3 1 Dr. Sumalatha Ardahya
2 S5CCSI01 Database Management System(I) 3 1+2 Mr. A V Krishna Mohan Abdul kalam Laboratory
3 S5CSI01 Artificial Intelligence and Machine Learning(I) 3 1+2 Ms. Swathi P Linux Laboratory
4 S5CSL01 Data Science with Python Lab 2 Project Laboratory
5 S5CSPE01 Compiler Design 3 0 Mr. A V Krishna Mohan Nano-02
6 S5CSPE02 Software Testing 3 0 Dr. T M Kirankumar CSL101
7 S5CSPE03 Computer Graphics & Image Processing 3 0 Ms. Shwetha A N Nano-03
8 S5CSPE04 Advanced Computer Architecture & Parallel 
Processing 3 0 Dr. H D Kallinatha 
TUE: CSL-103
THU: CSL-003
FRI: CSL-001
9 SHS04 Research Methodology and IPR 3 1 Dr. S H Adarsh
10 SHS05 Environmental Studies 2 0 Dr. Vishal R
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 8==
==Start of OCR for page 9==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: V SEMESTER ‘AI & DS’ LECTURE HALL NO: CSL-102
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM 5.00-6.00 PM
MONDAY RM&IPR PE MLT Lab (D1)/ DMV Lab (D2) SPM
(Online)
TUESDAY
RM&IPR DBMS MLT DBMS Lab (D1)/MLT Lab (D2)
WEDNESDAY
RM&IPR DBMS (SH) MLT EV PE RM&IPR(SH)
THURSDAY PE SQL Lab (D1 & D2)
FRIDAY EV MLT DBMS DBMS Lab (D2)/ DMV Lab (D1)
SATURDAY SPM SPM DBMS MLT(SH)
SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching 
hours/week Faculty in charge Venue
L T/P/SH
1 S5CCS02 Software Engineering and Project Management 3 1 Dr. Santhosh
2 S5CCSI01 Database Management System (I) 3 1+2 Dr. Bharathi P T Abdul Kalam Laboratory
3 S5CCSI02 Machine Learning Techniques (I) 3 1+2 Dr. R M Savithramma Linux Laboratory
4 S5CCSL02 Data Mining and Visualization Lab 2 Param Laboratory
5 S5CCSPE01 Information retrieval 3 0 Dr. N R Sunitha CSL102
6 S5CCSPE06 Business Intelligence and Analytics 3 0 Dr. Sumalatha Aradhya CSL105
 7 SHS04 Research Methodology and IPR 3 0 Dr. Nirankarnath Mishra
8 SHS05 Environmental Studies 2 0 Dr. Akhela U
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 9==
==Start of OCR for page 10==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: V SEMESTER ‘AI & ML’ LECTURE HALL NO: CSL-105
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY PE SPM RM&IPR DBMS Lab (M2)/ DMV Lab (M1) DBMS (SH)
TUESDAY SPM MLT RM&IPR
WEDNESDAY DBMS DBMS Lab (M1)/MLT Lab (M2) PE MLT(SH) RM&IPR (SH)
THURSDAY PE EV MLT MLT Lab (M1)/ DMV Lab (M2) SPM (SH)
FRIDAY RM&IPR DBMS SQL Lab (M1&M2)
SATURDAY MLT SPM EV DBMS
SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching 
hours/week Faculty in charge Venue
L T/P/SH
1 S5CCS02 Software Engineering and Project Management 3 1 Dr. T M Kiran Kumar 
2 S5CCSI01 Database Management System (I) 3 1+2 Dr. K R Prasnnakumara Abdul Kalam Laboratory
3 S5CCSI02 Machine Learning Techniques (I) 3 1+2 Dr. Ashwini B P Linux Laboratory
4 S5CCSL02 Data Mining and Visualization Lab 2 Param Laboratory
5 S5CCSPE01 Information retrieval 3 0 Dr. N R Sunitha CSL102
6 S5CCSPE06 Business Intelligence and Analytics 3 0 Dr. Sumalatha Aradhya CSL105
 7 SHS04 Research Methodology and IPR 3 0 Dr. Latha Shankar 
8 SHS05 Environmental Studies 2 0 Dr. Anupama C
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 10==
==Start of OCR for page 11==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: VII Semester CSE -A (NI) LECTURE HALL NO: AI-301
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM 5.00-6.00 PM
MONDAY OE AAI/QC RTBDA Lab (A2)/NLP Lab (A1) CS NLP GEN-AI
(Online)
TUESDAY CS Lab (A1)/NLP Lab (A2) NLP RTBDA
WEDNESDAY OE AAI/QC RTBDA CS RTBDA Lab (A1)/CS Lab (A2)
THURSDAY NLP CS
FRIDAY OE RTBDA QC
SATURDAY GEN-AI AAI/ GEN-AI
Sl. No. Subject
Code
Subject Name Teaching hours/week Faculty in charge Venues
L T/P
1 S7CSI03 Cyber Security(I) 3 2 Mr. Gururaj S P ACC1 lab
2 S7CCSI03 Natural Language Processing(I) 3 2 Dr. Srinivas K ACC2 lab
3 S7CS01 Real Time Big Data Analytics 3 2 Dr. N R Sunitha Kalpana Chawla Lab
4 S7CSPE02 Generative AI and Prompt Engineering 3 0 Dr. Praveen Kumar AI-301
5 S7CSPE06 Quantum Computing 3 0 Dr. H D Kallinatha AI-301
6
S7CCSPE03 Agentic AI 3 0 Dr. Mahesh Pandit/Mrs.Shilpa S P MON, WED- NANO-02
SAT-CSL001
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 11==
==Start of OCR for page 12==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: VII Semester CSE -B (NI) LECTURE HALL NO: AI-302
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 
AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM 5.00-6.00 PM
MONDAY OE AAI/QC NLP CS Gen AI 
(Online)
TUESDAY CS NLP Lab (B1)/CS Lab (B2)
WEDNESDAY OE AAI/QC RTBDA NLP
THURSDAY RTBDA Lab (B1)/NLP Lab (B2) RTBDA NLP
FRIDAY OE CS QC RTBDA RTBDA Lab (B2)/CS Lab (B1)
SATURDAY GEN-AI AAI/ GEN-AI
Sl. No. Subject
Code
Subject Name Teaching hours/week Faculty in charge Venues
L T/P
1 S7CSI03 Cyber Security(I) 3 2 Dr. Pramod T C ACC1 lab
2 S7CCSI03 Natural Language Processing(I) 3 2 Dr. Bharathi P T ACC2 lab
3 S7CS01 Real Time Big Data Analytics 3 2 Dr. A H Shantha kumar Kalpana Chawla Lab
4 S7CSPE02 Generative AI and Prompt Engineering 3 0 Dr. Praveen Kumar AI-301
5 S7CSPE06 Quantum Computing 3 0 Dr. H D Kallinatha AI-301
6
S7CCSPE03 Agentic AI 3 0
Dr. Mahesh Pandit/Mrs.Shilpa S P MON, WED- NANO-02
SAT-CSL001
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 12==
==Start of OCR for page 13==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: VII Semester CSE -C (NI) LECTURE HALL NO: AI-303
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 
AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM 5.00-6.00 PM
MONDAY OE AAI/QC RTBDA CS Gen AI 
(Online)
TUESDAY RTBDA Lab (C1)/NLP Lab (C2)
WEDNESDAY OE AAI/QC NLP Lab (C1)/CS Lab (C2) NLP CS RTBDA
THURSDAY NLP CS RTBDA Lab (C2)/CS Lab (C1)
FRIDAY OE RTBDA QC NLP
SATURDAY GEN-AI AAI/ GEN-AI
Sl. No. Subject
Code
Subject Name Teaching hours/week Faculty in charge Venues
L T/P
1 S7CSI03 Cyber Security(I) 3 2 Mr. Ravi V ACC1 lab
2 S7CCSI03 Natural Language Processing(I) 3 2 Dr. Bhargavi K ACC2 lab
3 S7CS01 Real Time Big Data Analytics 3 2 Dr. A H Shantha Kumara Kalpana Chawla Lab
4 S7CSPE02 Generative AI and Prompt Engineering 3 0 Dr. Praveen Kumar AI-301
5 S7CSPE06 Quantum Computing 3 0 Dr. H D Kallinatha AI-301
6
S7CCSPE03 Agentic AI 3 0
Dr. Mahesh Pandit/Mrs.Shilpa S P MON, WED- NANO-02
SAT-CSL001
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 13==
==Start of OCR for page 14==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: VII Semester CSE (I) LECTURE HALL NO: O n l i n e
DAYS
8.00 -9.00 
AM
9.00-10.00 
AM
10.30-
11.30 AM
11.30-12.30 
PM
Lunch Break
2.00-3.00 
PM
3.00-4.00 
PM 5.00 - 6.00PM 6.00 - 7.00PM
MONDAY NLP RTBDA
TUESDAY CS NLP
WEDNESDAY CS NLP
THURSDAY RTBDA CS
FRIDAY RTBDA
SATURDAY CS Lab (I) NLP Lab (I) RTBDA Lab (I)
Sl. No. Subject
Code
Subject Name Teaching
hours/week
Faculty in
charge
Venues
L T/P
1 S7CSI03 Cyber Security(I) 3 2 Mr. Gururaj S P ACC1 lab
2 S7CCSI03 Natural Language Processing(I) 3 2 Dr. Sheela S ACC2 lab
3 S7CS01 Real Time Big Data Analytics 3 2 Dr. Shruthi K Kalpana Chawla Lab
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 14==
==Start of OCR for page 15==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: VII Semester AI&DS (NI) LECTURE HALL NO: Nano-01
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM 5.00-6.00 PM
MONDAY OE NLP DL Lab (D2)/Gen-AI Lab (D1)
BC-AI
(Online)
TUESDAY DL NLP GEN-AI XAI
(Online)
WEDNESDAY OE GEN-AI NLP DL
THURSDAY GEN-AI DL Lab (D1)/ NLP Lab (D2)
FRIDAY OE DL NLP Lab(D1)/Gen-AI Lab(D2)
SATURDAY BC-AI/XAI BC-AI/XAI
Sl.
No.
Subject
Code
Subject Name Teaching
hours/week
Faculty in charge Venues
L T/P
1 S7CCSI02 Deep Learning (I) 3 2 Dr. Anupama T A ACC1 Lab
2 S7CCSI03 Natural Language processing (I) 3 2 Dr. Sheela S ACC2 Lab
3 S7AD01 Generative AI & Prompt Engineering 3 2 Dr. Ashwini B P Airavata Lab
4 S7CCSPE01 Explainable and Responsible AI 3 0 Dr. Hanumanthraju NANO-02
5 S7CCSPE05 Blockchain Traced AI 3 0 Dr. Mahesh Kumar NANO-01
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 15==
==Start of OCR for page 16==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: VII Semester AI&ML (NI) LECTURE HALL NO: AI-304
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM 5.00-6.00 PM
MONDAY OE DL FL DL Lab (M2)/FL Lab (M1) BC-AI
(Online)
TUESDAY FL DL GEN-AI XAI
(Online)
WEDNESDAY OE DL GEN-AI FL
THURSDAY DL Lab (M1)/Gen-AI Lab (M2)
FRIDAY OE GEN-AI GEN-AI Lab (M1)/FL Lab (M2)
SATURDAY BC-AI/XAI BC-AI/XAI
Sl.
No.
Subject
Code
Subject Name Teaching
hours/week
Faculty in charge Venues
L T/P
1 S7CCSI02 Deep Learning (I) 3 2 Dr. Ravi V BRAHMAGUPTHA Lab
2 S7CI02 Federated Learning 3 2 Dr. Akshatha Y ACC2 Lab
3 S7CII01 Generative AI and Prompt Engineering(I) 3 2 Dr. Sowmya M N Airavata Lab
4 S7CCSPE01 Explainable and Responsible AI 3 0 Dr. Hanumanthraju NANO-02
5 S7CCSPE05 Blockchain traced AI 3 0 Dr. Mahesh Kumar M NANO-01
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 16==
==Start of OCR for page 17==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: VII Semester AI&DS + AI&ML (I) LECTURE HALL NO: Online
DAYS
8.00 -9.00 
AM
9.00-10.00 
AM
10.30-
11.30 AM
11.30-12.30 
PM
Lunch Break
2.00-3.00 
PM
3.00-4.00 
PM 5.00 - 6.00PM 6.00 - 7.00PM
MONDAY NLP/FL DL
TUESDAY GEN-AI NLP/FL
WEDNESDAY GEN-AI NLP/FL
THURSDAY GEN-AI DL
FRIDAY DL
SATURDAY
Gen-AI Lab 
(AI&DS+AI&ML)
NLP Lab/ FL Lab
(AI&DS+AI&ML)
DL Lab (I)
(AI&DS+AI&ML)
Sl.
No.
Subject Code Subject Name Teaching hours/week Faculty in
charge
Venues
L T/P
1 S7CCSI02 Deep Learning (I) 3 2 Mr. Ravi V ACC1 Lab
2 S7CI02 Federated Learning 3 2 Dr. Bhargavi K ACC2 Lab
S7CCSI03 Natural Language Processing 3 2 Dr. Sheela S ACC2 Lab
3 S7AD01/S7CII01 Generative AI and Prompt Engineering(I) 3 2 Dr. Sowmya M N Airavata Lab
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 17==
==Start of OCR for page 18==
Siddaganga Institute of Technology, Tumakuru
Department of Computer Science and Engineering
 TIMETABLE FOR ODD SEMESTER 2026-2027
CLASS: M.Tech CSE I SEMESTER LECTURE HALL NO: PG-CSE
DAYS 8.00 -9.00 AM 9.00-10.00 AM 10.30-11.30 AM 11.30-12.30 PM
Lunch Break
2.00-3.00 PM 3.00-4.00 PM 4.00-5.00 PM
MONDAY AACN Lab DOSA AMCS ACO RM PoDS
TUESDAY PoDS SARP ACO ACT DOSA Lab AMCS
WEDNESDAY AACN RM
THURSDAY RM DOSA ACO ACT ACO Lab
FRIDAY AACN AMCS ACT
SATURDAY SARP Lab PoDS Lab
SH-Study Hour
Sl.
No.
Subject
Code
Subject Name Teaching hours/week Faculty in charge
L T/P
1 S1SCS04 Advanced Mathematics in Computer Science 3 0 Mr. A V Krishnamohan
2 S1SCS01 Algorithms Complexity and Optimization 3 2 Dr. M B Nirmala
3 S1SCS02 Analytical Approach to Computer Networks 2 2 Dr. K G Manjunatha
4 S1SCS03 Distributed Operating System Algorithms 2 2 Dr. K N Shreenath
5 S1SCSE13 Principles of Data science 2 2 Dr. Ashwini B P
6 S1SCSE21 Advanced Computing Technologies 3 0 Dr. R Sumathi
7 S1PGRM Research Methodology and IPR 3 0
8 S1SCSl1 Statistical Analysis using R & Python 1 2 Dr. Sumalatha Aradhya
Timetable Coordinators HOD Principal
Dr. R M Savithramma Dr. R Sumathi 
Dr. Ashwini B P 
Dr. Sowmya M N
 Date: 29-08-2026
==End of OCR for page 18==
`;

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function generateSectionId(className) {
  // e.g. "III SEMESTER ‘A’ Section" -> sit-cse-iii-a
  // e.g. "V SEMESTER ‘AI & DS’" -> sit-cse-v-aiml (wait, AI&DS)
  let base = 'sit-cse-';
  let sem = '';
  if (className.includes('III')) sem = 'iii';
  else if (className.includes('VII')) sem = 'vii';
  else if (className.includes('V')) sem = 'v';
  else if (className.includes('M.Tech')) sem = 'mtech';

  let secMatch = className.match(/[‘']?([A-Z0-9\s&]+)[’']?\s*(Section|\(NI\)|\(I\))?/i);
  let sec = '';
  
  if (className.includes('M.Tech')) {
    sec = 'cse-i';
  } else if (className.includes('AI & DS') || className.includes('AI&DS')) {
    sec = 'aids';
    if (className.includes('+')) sec += '-aiml';
    if (className.includes('(I)')) sec += '-i';
  } else if (className.includes('AI & ML') || className.includes('AI&ML')) {
    sec = 'aiml';
  } else {
    // try to find letter section A, B, C, D, M
    let letterMatch = className.match(/[‘']?([A-Z])[’']?\s*Section/);
    if (letterMatch) sec = letterMatch[1].toLowerCase();
    else if (className.includes('CSE -A')) sec = 'a';
    else if (className.includes('CSE -B')) sec = 'b';
    else if (className.includes('CSE -C')) sec = 'c';
    else if (className.includes('CSE (I)')) sec = 'i';
  }

  return (base + sem + '-' + sec).replace(/-$/, '');
}

function parseTimetable() {
  const pages = OCR_TEXT.split(/==Start of OCR for page \d+==/).filter(p => p.trim() !== '');
  console.log(`Found ${pages.length} pages`);
  const allSections = [];

  for (const page of pages) {
    if (page.trim() === '') continue;
    const lines = page.split('\n').map(l => l.trim()).filter(l => l !== '');
    
    let className = '';
    let lectureHall = '';
    
    // Find class line
    const classLine = lines.find(l => l.startsWith('CLASS:'));
    if (classLine) {
      const parts = classLine.split('LECTURE HALL NO:');
      className = parts[0].replace('CLASS:', '').trim();
      lectureHall = parts[1] ? parts[1].trim() : '';
      console.log(`Page parsed class name: ${className}`);
    } else {
      console.log(`No class line found in page. First line: ${lines[0]}`);
    }

    if (!className) continue;
    
    const sectionId = generateSectionId(className);

    // Extract Subjects Table
    const subjects = [];
    let inSubjectsTable = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!inSubjectsTable && line.match(/^1\s+[A-Z0-9]+\s+/)) {
        inSubjectsTable = true;
      }
      
      if (inSubjectsTable) {
        if (line.startsWith('Timetable Coordinators')) break;
        // Simple match: starts with number, then subject code (alphanumeric), then the rest
        const match = line.match(/^(\d+)\s+([A-Z0-9]+)\s+(.+)$/);
        
        if (match) {
          const code = match[2];
          let rest = match[3];
          
          let faculty = 'Unknown';
          let venue = lectureHall;
          
          // Try to extract faculty (look for Dr., Mr., Ms., Mrs.)
          const facMatch = rest.match(/(.*?)\s+(Dr\.|Mr\.|Ms\.|Mrs\.)\s+([A-Za-z\s\.]+)(?:\s+(.*))?/);
          let name = rest;
          if (facMatch) {
            name = facMatch[1].trim();
            faculty = (facMatch[2] + " " + facMatch[3]).trim();
            if (facMatch[4]) venue = facMatch[4].trim();
          } else {
            // Remove teaching hours (e.g. "3 1" or "3 1+2" or "3 0")
            rest = rest.replace(/\s+\d\s+[\d\+]+\s+/, ' ');
            name = rest;
          }

          subjects.push({
            code,
            name,
            faculty,
            venue
          });
        }
      }
    }

    // Now extract grid (very rudimentary since format varies heavily)
    // For a real production app, manual review of the JSON is necessary.
    // We will dump the raw rows for the grid to process.
    let gridLines = [];
    let inGrid = false;
    for (const line of lines) {
      if (line.startsWith('DAYS')) {
        inGrid = true; continue;
      }
      if (inGrid) {
        if (line.startsWith('SH-Study') || line.startsWith('*SH-Study') || line.startsWith('Sl.')) {
          break;
        }
        if (line.match(/^(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY)/)) {
          gridLines.push(line);
        }
      }
    }

    allSections.push({
      id: sectionId,
      name: className,
      room: lectureHall,
      subjects,
      rawGrid: gridLines
    });
  }

  fs.writeFileSync(path.join(__dirname, 'parsed-sections.json'), JSON.stringify(allSections, null, 2));
}

parseTimetable();
