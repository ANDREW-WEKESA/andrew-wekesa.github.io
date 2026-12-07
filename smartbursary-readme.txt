# SmartBursary — NG-CDF Management System

## Overview
Production-ready bursary management system for Kenya's NG-CDF. Digitizes the entire bursary lifecycle from student application to award letter generation.

## Complete Workflow
1. Student Registration - Create account with personal details
2. Application Submission - Fill smart forms with auto-fill
3. Document Upload - Attach fees structure, ID, admission letter
4. Constituency Selection - Choose from 15 real Kenya constituencies
5. Admin Review - Constituency admins review applications
6. Verification - Documents verified against requirements
7. Committee Review - Final review by bursary committee
8. Approval/Rejection - Decision made with reasons
9. PDF Generation - Automatic award letter creation
10. Notification - Email and SMS via Africa's Talking
11. Disbursement - Track payment status

## Tech Stack
**Frontend:** React 18, Vite, React Router, Axios, React Hook Form
**Backend:** FastAPI (Python), Uvicorn, Pydantic, Python-JOSE, ReportLab (PDF)
**Database:** PostgreSQL, SQLAlchemy ORM, Alembic migrations
**APIs:** SendGrid (Email), Africa's Talking (SMS), Cloudinary (Storage)
**Deployment:** Vercel (Frontend), Render (Backend + DB)

## Status
Live in Production

## Links
- Live: https://smart-bursary-xijg-git-main-andrew-wekesas-projects.vercel.app/
- GitHub: https://github.com/ANDREW-WEKESA/SmartBursary
