// server.ts
import dotenv from "dotenv";
import express from "express";
import fs3 from "fs";
import path3 from "path";
import crypto2 from "crypto";
import multer from "multer";
import JSZip from "jszip";
import { z } from "zod";
import { createServer as createViteServer } from "vite";

// server/db.ts
import fs from "fs";
import path from "path";
var DATA_DIR = path.resolve(process.cwd(), "data");
var UPLOADS_DIR = path.resolve(DATA_DIR, "uploads");
var DB_PATH = path.resolve(DATA_DIR, "artikshop-db.json");
var DEFAULT_CATEGORIES = [
  { id: 1, slug: "digital-goods", name: "\u0426\u0438\u0444\u0440\u043E\u0432\u044B\u0435 \u0442\u043E\u0432\u0430\u0440\u044B", description: "\u0424\u0430\u0439\u043B\u044B, \u0448\u0430\u0431\u043B\u043E\u043D\u044B, \u043D\u0430\u0431\u043E\u0440\u044B \u0438 \u043C\u0433\u043D\u043E\u0432\u0435\u043D\u043D\u0430\u044F \u0430\u0432\u0442\u043E\u0432\u044B\u0434\u0430\u0447\u0430", sortOrder: 1, isActive: true },
  { id: 2, slug: "design", name: "\u0414\u0438\u0437\u0430\u0439\u043D", description: "\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u0435 \u043F\u0440\u043E\u0435\u043A\u0442\u043E\u0432, \u0431\u0440\u0435\u043D\u0434\u0438\u043D\u0433 \u0438 \u0432\u0438\u0437\u0443\u0430\u043B\u044C\u043D\u044B\u0435 \u0441\u0438\u0441\u0442\u0435\u043C\u044B", sortOrder: 2, isActive: true },
  { id: 3, slug: "avatars", name: "\u0410\u0432\u0430\u0442\u0430\u0440\u043A\u0438", description: "\u0410\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0435 \u0430\u0432\u0430\u0442\u0430\u0440\u043A\u0438 \u0438 \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u0435 \u043F\u0440\u043E\u0444\u0438\u043B\u0435\u0439", sortOrder: 3, isActive: true },
  { id: 4, slug: "video-editing", name: "\u0412\u0438\u0434\u0435\u043E\u043C\u043E\u043D\u0442\u0430\u0436", description: "\u041C\u043E\u043D\u0442\u0430\u0436 \u0440\u043E\u043B\u0438\u043A\u043E\u0432, \u0442\u0438\u0437\u0435\u0440\u044B \u0438 \u0434\u0438\u043D\u0430\u043C\u0438\u0447\u043D\u044B\u0435 \u043A\u043B\u0438\u043F\u044B", sortOrder: 4, isActive: true },
  { id: 5, slug: "websites", name: "\u0421\u043E\u0437\u0434\u0430\u043D\u0438\u0435 \u0441\u0430\u0439\u0442\u043E\u0432", description: "\u041B\u0435\u043D\u0434\u0438\u043D\u0433\u0438, \u0432\u0435\u0431-\u043C\u0430\u0433\u0430\u0437\u0438\u043D\u044B \u0438 \u0430\u0434\u0430\u043F\u0442\u0438\u0432\u043D\u044B\u0435 \u0438\u043D\u0442\u0435\u0440\u0444\u0435\u0439\u0441\u044B", sortOrder: 5, isActive: true },
  { id: 6, slug: "telegram-bots", name: "Telegram-\u0431\u043E\u0442\u044B", description: "\u0411\u043E\u0442\u044B \u043F\u043E\u0434 \u043A\u043B\u044E\u0447, Mini App \u0438 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0437\u0430\u0446\u0438\u044F", sortOrder: 6, isActive: true },
  { id: 7, slug: "programming", name: "\u041F\u0440\u043E\u0433\u0440\u0430\u043C\u043C\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435", description: "\u0421\u043A\u0440\u0438\u043F\u0442\u044B, API, \u0438\u043D\u0442\u0435\u0433\u0440\u0430\u0446\u0438\u0438 \u0438 \u0441\u0435\u0440\u0432\u0435\u0440\u043D\u0430\u044F \u043B\u043E\u0433\u0438\u043A\u0430", sortOrder: 7, isActive: true },
  { id: 8, slug: "custom-services", name: "\u0418\u043D\u0434\u0438\u0432\u0438\u0434\u0443\u0430\u043B\u044C\u043D\u044B\u0435 \u0443\u0441\u043B\u0443\u0433\u0438", description: "\u041F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u0441 \u0441\u043E\u043F\u0440\u043E\u0432\u043E\u0436\u0434\u0435\u043D\u0438\u0435\u043C \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430", sortOrder: 8, isActive: true }
];
var DEFAULT_LEGAL_PAGES = [
  {
    slug: "offer",
    title: "\u041F\u0443\u0431\u043B\u0438\u0447\u043D\u0430\u044F \u043E\u0444\u0435\u0440\u0442\u0430",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sections: [
      {
        heading: "1. \u041E\u0431\u0449\u0438\u0435 \u043F\u043E\u043B\u043E\u0436\u0435\u043D\u0438\u044F",
        paragraphs: [
          "\u041D\u0430\u0441\u0442\u043E\u044F\u0449\u0438\u0439 \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442 \u044F\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u043E\u0444\u0438\u0446\u0438\u0430\u043B\u044C\u043D\u044B\u043C \u043F\u0440\u0435\u0434\u043B\u043E\u0436\u0435\u043D\u0438\u0435\u043C (\u043F\u0443\u0431\u043B\u0438\u0447\u043D\u043E\u0439 \u043E\u0444\u0435\u0440\u0442\u043E\u0439) \u0441\u0430\u043C\u043E\u0437\u0430\u043D\u044F\u0442\u043E\u0433\u043E \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0430 (\u043F\u043B\u0430\u0442\u0435\u043B\u044C\u0449\u0438\u043A\u0430 \u043D\u0430\u043B\u043E\u0433\u0430 \u043D\u0430 \u043F\u0440\u043E\u0444\u0435\u0441\u0441\u0438\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0439 \u0434\u043E\u0445\u043E\u0434, \u041D\u041F\u0414), \u043E\u0441\u0443\u0449\u0435\u0441\u0442\u0432\u043B\u044F\u044E\u0449\u0435\u0433\u043E \u0440\u0435\u0430\u043B\u0438\u0437\u0430\u0446\u0438\u044E \u0446\u0438\u0444\u0440\u043E\u0432\u044B\u0445 \u0442\u043E\u0432\u0430\u0440\u043E\u0432 \u0438 \u0443\u0441\u043B\u0443\u0433 \u0447\u0435\u0440\u0435\u0437 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442-\u043C\u0430\u0433\u0430\u0437\u0438\u043D ARTIKSHOP.",
          "\u0410\u043A\u0446\u0435\u043F\u0442\u043E\u043C \u043E\u0444\u0435\u0440\u0442\u044B \u044F\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u0435 \u0437\u0430\u043A\u0430\u0437\u0430 \u0441 \u043E\u0442\u043C\u0435\u0442\u043A\u043E\u0439 \u043E \u0441\u043E\u0433\u043B\u0430\u0441\u0438\u0438 \u0441 \u0435\u0451 \u0443\u0441\u043B\u043E\u0432\u0438\u044F\u043C\u0438 \u0438 \u043F\u043E\u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0430\u044F \u043E\u043F\u043B\u0430\u0442\u0430 \u0442\u043E\u0432\u0430\u0440\u0430 \u0438\u043B\u0438 \u0443\u0441\u043B\u0443\u0433\u0438 \u0447\u0435\u0440\u0435\u0437 Robokassa (\u043D\u0430 \u0441\u0430\u0439\u0442\u0435) \u043B\u0438\u0431\u043E Telegram Stars (\u0432\u043D\u0443\u0442\u0440\u0438 Telegram)."
        ]
      },
      {
        heading: "2. \u041F\u0440\u0435\u0434\u043C\u0435\u0442 \u0434\u043E\u0433\u043E\u0432\u043E\u0440\u0430",
        paragraphs: [
          "\u041F\u0440\u043E\u0434\u0430\u0432\u0435\u0446 \u043E\u0431\u044F\u0437\u0443\u0435\u0442\u0441\u044F \u043F\u0435\u0440\u0435\u0434\u0430\u0442\u044C \u041F\u043E\u043A\u0443\u043F\u0430\u0442\u0435\u043B\u044E \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0435 \u0446\u0438\u0444\u0440\u043E\u0432\u044B\u0435 \u0442\u043E\u0432\u0430\u0440\u044B (\u0447\u0435\u0440\u0435\u0437 \u0437\u0430\u0449\u0438\u0449\u0451\u043D\u043D\u0443\u044E \u043E\u0434\u043D\u043E\u0440\u0430\u0437\u043E\u0432\u0443\u044E \u0441\u0441\u044B\u043B\u043A\u0443 \u0430\u0432\u0442\u043E\u0432\u044B\u0434\u0430\u0447\u0438) \u043B\u0438\u0431\u043E \u043E\u043A\u0430\u0437\u0430\u0442\u044C \u0441\u043E\u0433\u043B\u0430\u0441\u043E\u0432\u0430\u043D\u043D\u044B\u0435 \u0446\u0438\u0444\u0440\u043E\u0432\u044B\u0435 \u0443\u0441\u043B\u0443\u0433\u0438 \u0432 \u0443\u043A\u0430\u0437\u0430\u043D\u043D\u044B\u0435 \u0432 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0435 \u0441\u0440\u043E\u043A\u0438.",
          "\u041F\u0440\u043E\u0434\u0430\u0432\u0435\u0446 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u0435\u0442 \u043E\u0442 \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0433\u043E \u0438\u043C\u0435\u043D\u0438 \u043A\u0430\u043A \u0435\u0434\u0438\u043D\u0441\u0442\u0432\u0435\u043D\u043D\u044B\u0439 \u043F\u0440\u043E\u0434\u0430\u0432\u0435\u0446 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B. \u041F\u0440\u0438\u0451\u043C \u043F\u043B\u0430\u0442\u0435\u0436\u0435\u0439 \u0442\u0440\u0435\u0442\u044C\u0438\u0445 \u043B\u0438\u0446, \u0441\u043F\u043B\u0438\u0442\u044B \u0438 \u044D\u0441\u043A\u0440\u043E\u0443 \u043D\u0435 \u043F\u0440\u0438\u043C\u0435\u043D\u044F\u044E\u0442\u0441\u044F."
        ]
      },
      {
        heading: "3. \u041E\u043F\u043B\u0430\u0442\u0430, \u0447\u0435\u043A\u0438 \u041D\u041F\u0414 \u0438 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u0435 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F",
        paragraphs: [
          "\u041F\u043E \u043A\u0430\u0436\u0434\u043E\u043C\u0443 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D\u043D\u043E\u043C\u0443 \u043F\u043B\u0430\u0442\u0435\u0436\u0443 \u0444\u043E\u0440\u043C\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u0447\u0435\u043A \u0441\u0430\u043C\u043E\u0437\u0430\u043D\u044F\u0442\u043E\u0433\u043E (\u041D\u041F\u0414) \u0447\u0435\u0440\u0435\u0437 \u0441\u0435\u0440\u0432\u0438\u0441 \u0420\u043E\u0431\u043E\u0447\u0435\u043A\u0438 \u0421\u041C\u0417 \u0438\u043B\u0438 \xAB\u041C\u043E\u0439 \u043D\u0430\u043B\u043E\u0433\xBB. \u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0438\u044F \u043F\u043B\u0430\u0442\u0451\u0436\u043D\u043E\u0439 \u0441\u0438\u0441\u0442\u0435\u043C\u044B \u043D\u0435 \u0437\u0430\u043C\u0435\u043D\u044F\u0435\u0442 \u0447\u0435\u043A \u041D\u041F\u0414.",
          "\u041F\u043E\u043A\u0443\u043F\u0430\u0442\u0435\u043B\u044C \u0432\u043F\u0440\u0430\u0432\u0435 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044C \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u0435 \u0442\u043E\u0432\u0430\u0440\u0430 \u0438\u043B\u0438 \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u0430 \u0443\u0441\u043B\u0443\u0433\u0438 \u0432 \u043B\u0438\u0447\u043D\u043E\u043C \u043A\u0430\u0431\u0438\u043D\u0435\u0442\u0435 \u043B\u0438\u0431\u043E \u043F\u043E\u0434\u0430\u0442\u044C \u043E\u0431\u043E\u0441\u043D\u043E\u0432\u0430\u043D\u043D\u043E\u0435 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0435 (\u0441\u043F\u043E\u0440) \u0434\u043E \u0438\u0441\u0442\u0435\u0447\u0435\u043D\u0438\u044F \u0441\u0440\u043E\u043A\u0430 \u0430\u0432\u0442\u043E\u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u044F."
        ]
      }
    ]
  },
  {
    slug: "privacy",
    title: "\u041F\u043E\u043B\u0438\u0442\u0438\u043A\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sections: [
      {
        heading: "1. \u0421\u043E\u0441\u0442\u0430\u0432 \u043E\u0431\u0440\u0430\u0431\u0430\u0442\u044B\u0432\u0430\u0435\u043C\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445",
        paragraphs: [
          "\u041E\u0431\u0440\u0430\u0431\u0430\u0442\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u0442\u043E\u043B\u044C\u043A\u043E \u0434\u0430\u043D\u043D\u044B\u0435, \u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u044B\u0435 \u0434\u043B\u044F \u0438\u0441\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F \u0437\u0430\u043A\u0430\u0437\u0430, \u0444\u043E\u0440\u043C\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u044F \u0447\u0435\u043A\u043E\u0432 \u041D\u041F\u0414, \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0438 \u0438 \u0441\u043E\u0431\u043B\u044E\u0434\u0435\u043D\u0438\u044F \u0437\u0430\u043A\u043E\u043D\u043E\u0434\u0430\u0442\u0435\u043B\u044C\u0441\u0442\u0432\u0430: \u0438\u043C\u044F, \u0430\u0434\u0440\u0435\u0441 \u044D\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u043E\u0439 \u043F\u043E\u0447\u0442\u044B, Telegram ID/username, IP-\u0430\u0434\u0440\u0435\u0441 \u0438 \u043E\u0442\u043C\u0435\u0442\u043A\u0438 \u043E \u0441\u043E\u0433\u043B\u0430\u0441\u0438\u044F\u0445."
        ]
      },
      {
        heading: "2. \u0425\u0440\u0430\u043D\u0435\u043D\u0438\u0435 \u0438 \u0437\u0430\u0449\u0438\u0442\u0430",
        paragraphs: [
          "\u041F\u0435\u0440\u0435\u0434\u0430\u0447\u0430 \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u0441\u0443\u0449\u0435\u0441\u0442\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u043F\u043E \u0437\u0430\u0449\u0438\u0449\u0451\u043D\u043D\u043E\u043C\u0443 \u043F\u0440\u043E\u0442\u043E\u043A\u043E\u043B\u0443 HTTPS. \u041F\u0430\u0440\u043E\u043B\u0438 \u0445\u0440\u0430\u043D\u044F\u0442\u0441\u044F \u0438\u0441\u043A\u043B\u044E\u0447\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0432 \u0432\u0438\u0434\u0435 \u043A\u0440\u0438\u043F\u0442\u043E\u0433\u0440\u0430\u0444\u0438\u0447\u0435\u0441\u043A\u0438\u0445 \u0445\u0435\u0448\u0435\u0439 (scrypt/bcrypt), \u0430 \u043F\u043B\u0430\u0442\u0451\u0436\u043D\u044B\u0435 \u0441\u0435\u043A\u0440\u0435\u0442\u044B \u0440\u0430\u0437\u043C\u0435\u0449\u0435\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0435.",
          "\u041F\u043E\u043A\u0443\u043F\u0430\u0442\u0435\u043B\u044C \u0432\u043F\u0440\u0430\u0432\u0435 \u0437\u0430\u043F\u0440\u043E\u0441\u0438\u0442\u044C \u0443\u0442\u043E\u0447\u043D\u0435\u043D\u0438\u0435 \u0438\u043B\u0438 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u0435 \u0441\u0432\u043E\u0438\u0445 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445 \u0447\u0435\u0440\u0435\u0437 \u0440\u0430\u0437\u0434\u0435\u043B \xAB\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430\xBB, \u0437\u0430 \u0438\u0441\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435\u043C \u0434\u0430\u043D\u043D\u044B\u0445, \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435 \u043A\u043E\u0442\u043E\u0440\u044B\u0445 \u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E \u043F\u043E \u0437\u0430\u043A\u043E\u043D\u0443 \u043E \u043D\u0430\u043B\u043E\u0433\u043E\u0432\u043E\u043C \u0443\u0447\u0451\u0442\u0435."
        ]
      }
    ]
  },
  {
    slug: "consent",
    title: "\u0421\u043E\u0433\u043B\u0430\u0441\u0438\u0435 \u043D\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0443 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sections: [
      {
        heading: "1. \u041F\u0440\u0435\u0434\u043C\u0435\u0442 \u0441\u043E\u0433\u043B\u0430\u0441\u0438\u044F",
        paragraphs: [
          "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C \u0441\u0432\u043E\u0431\u043E\u0434\u043D\u043E, \u0441\u0432\u043E\u0435\u0439 \u0432\u043E\u043B\u0435\u0439 \u0438 \u0432 \u0441\u0432\u043E\u0451\u043C \u0438\u043D\u0442\u0435\u0440\u0435\u0441\u0435 \u0434\u0430\u0451\u0442 \u0441\u043E\u0433\u043B\u0430\u0441\u0438\u0435 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0443 ARTIKSHOP \u043D\u0430 \u043E\u0431\u0440\u0430\u0431\u043E\u0442\u043A\u0443 \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u043D\u044B\u0445 \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445 (\u0441\u0431\u043E\u0440, \u0437\u0430\u043F\u0438\u0441\u044C, \u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435, \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0435, \u043F\u0435\u0440\u0435\u0434\u0430\u0447\u0443 \u043F\u043B\u0430\u0442\u0451\u0436\u043D\u044B\u043C \u0438 \u043D\u0430\u043B\u043E\u0433\u043E\u0432\u044B\u043C \u0441\u0435\u0440\u0432\u0438\u0441\u0430\u043C \u0432 \u0446\u0435\u043B\u044F\u0445 \u0438\u0441\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F \u0437\u0430\u043A\u0430\u0437\u0430 \u0438 \u0432\u044B\u0434\u0430\u0447\u0438 \u0447\u0435\u043A\u0430 \u041D\u041F\u0414).",
          "\u0421\u043E\u0433\u043B\u0430\u0441\u0438\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u0435\u0442 \u0434\u043E \u043C\u043E\u043C\u0435\u043D\u0442\u0430 \u0435\u0433\u043E \u043E\u0442\u0437\u044B\u0432\u0430 \u043F\u0443\u0442\u0451\u043C \u043D\u0430\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u044F \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044F \u0432 \u0441\u043B\u0443\u0436\u0431\u0443 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0438 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430."
        ]
      }
    ]
  },
  {
    slug: "terms",
    title: "\u041F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u0441\u043A\u043E\u0435 \u0441\u043E\u0433\u043B\u0430\u0448\u0435\u043D\u0438\u0435",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sections: [
      {
        heading: "1. \u041F\u0440\u0430\u0432\u0438\u043B\u0430 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u044F \u0441\u0435\u0440\u0432\u0438\u0441\u0430",
        paragraphs: [
          "\u0417\u0430\u043F\u0440\u0435\u0449\u0430\u0435\u0442\u0441\u044F \u043F\u0440\u0435\u0434\u043F\u0440\u0438\u043D\u0438\u043C\u0430\u0442\u044C \u043F\u043E\u043F\u044B\u0442\u043A\u0438 \u043E\u0431\u0445\u043E\u0434\u0430 \u0437\u0430\u0449\u0438\u0442\u044B \u0441\u0441\u044B\u043B\u043E\u043A \u0430\u0432\u0442\u043E\u0432\u044B\u0434\u0430\u0447\u0438, \u043F\u043E\u0432\u0442\u043E\u0440\u043D\u043E\u0433\u043E \u0441\u043A\u0430\u0447\u0438\u0432\u0430\u043D\u0438\u044F \u043F\u043E \u043D\u0435\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u043C \u0442\u043E\u043A\u0435\u043D\u0430\u043C, \u043F\u043E\u0434\u0431\u043E\u0440\u0430 \u043F\u0430\u0440\u043E\u043B\u0435\u0439 \u043A \u0430\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0430\u0442\u0438\u0432\u043D\u044B\u043C \u0440\u0430\u0437\u0434\u0435\u043B\u0430\u043C \u0438 \u0440\u0430\u0441\u043F\u0440\u043E\u0441\u0442\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u043F\u0440\u0438\u043E\u0431\u0440\u0435\u0442\u0451\u043D\u043D\u044B\u0445 \u043C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u043E\u0432 \u0431\u0435\u0437 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u044F \u043F\u0440\u0430\u0432\u043E\u043E\u0431\u043B\u0430\u0434\u0430\u0442\u0435\u043B\u044F.",
          "\u0412 \u0441\u043B\u0443\u0447\u0430\u0435 \u043D\u0430\u0440\u0443\u0448\u0435\u043D\u0438\u044F \u043F\u0440\u0430\u0432\u0438\u043B \u0434\u043E\u0441\u0442\u0443\u043F \u0443\u0447\u0451\u0442\u043D\u043E\u0439 \u0437\u0430\u043F\u0438\u0441\u0438 \u0438\u043B\u0438 Telegram ID \u043C\u043E\u0436\u0435\u0442 \u0431\u044B\u0442\u044C \u043E\u0433\u0440\u0430\u043D\u0438\u0447\u0435\u043D \u0441 \u0443\u043A\u0430\u0437\u0430\u043D\u0438\u0435\u043C \u043F\u0440\u0438\u0447\u0438\u043D\u044B \u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u043A\u0438."
        ]
      }
    ]
  },
  {
    slug: "services-terms",
    title: "\u0423\u0441\u043B\u043E\u0432\u0438\u044F \u043E\u043A\u0430\u0437\u0430\u043D\u0438\u044F \u0443\u0441\u043B\u0443\u0433",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sections: [
      {
        heading: "1. \u041F\u043E\u0440\u044F\u0434\u043E\u043A \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F \u0437\u0430\u0434\u0430\u0447",
        paragraphs: [
          "\u041F\u043E\u0441\u043B\u0435 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u044F \u043E\u043F\u043B\u0430\u0442\u044B \u0441\u043E\u0437\u0434\u0430\u0451\u0442\u0441\u044F \u0437\u0430\u0434\u0430\u043D\u0438\u0435 \u0432 \u043E\u0447\u0435\u0440\u0435\u0434\u0438 \u0443\u0441\u043B\u0443\u0433. \u041F\u0440\u043E\u0434\u0430\u0432\u0435\u0446 \u043F\u0440\u0438\u0441\u0442\u0443\u043F\u0430\u0435\u0442 \u043A \u0440\u0430\u0431\u043E\u0442\u0435 \u043F\u043E\u0441\u043B\u0435 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u0438\u0441\u0445\u043E\u0434\u043D\u044B\u0445 \u043C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u043E\u0432 \u0438 \u0442\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u043E\u0433\u043E \u0437\u0430\u0434\u0430\u043D\u0438\u044F \u043E\u0442 \u041F\u043E\u043A\u0443\u043F\u0430\u0442\u0435\u043B\u044F.",
          "\u0421\u0442\u0430\u0442\u0443\u0441\u044B \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F (\xAB\u043D\u043E\u0432\u044B\u0439\xBB, \xAB\u043E\u0436\u0438\u0434\u0430\u0435\u0442 \u043D\u0430\u0447\u0430\u043B\u0430\xBB, \xAB\u0432 \u0440\u0430\u0431\u043E\u0442\u0435\xBB, \xAB\u043D\u0443\u0436\u043D\u0430 \u0438\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0438\u044F\xBB, \xAB\u043D\u0430 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0435\xBB, \xAB\u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\xBB) \u043E\u0442\u043E\u0431\u0440\u0430\u0436\u0430\u044E\u0442\u0441\u044F \u0432 \u043B\u0438\u0447\u043D\u043E\u043C \u043A\u0430\u0431\u0438\u043D\u0435\u0442\u0435 \u0438 \u0434\u0443\u0431\u043B\u0438\u0440\u0443\u044E\u0442\u0441\u044F \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u044F\u043C\u0438."
        ]
      }
    ]
  },
  {
    slug: "refunds",
    title: "\u0423\u0441\u043B\u043E\u0432\u0438\u044F \u0432\u043E\u0437\u0432\u0440\u0430\u0442\u0430 \u0438 \u043E\u0442\u043C\u0435\u043D\u044B",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sections: [
      {
        heading: "1. \u0426\u0438\u0444\u0440\u043E\u0432\u044B\u0435 \u0442\u043E\u0432\u0430\u0440\u044B \u0438 \u0443\u0441\u043B\u0443\u0433\u0438",
        paragraphs: [
          "\u0412\u043E\u0437\u0432\u0440\u0430\u0442 \u0432\u043E\u0437\u043C\u043E\u0436\u0435\u043D \u043F\u0440\u0438 \u0442\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u043E\u0439 \u043D\u0435\u0432\u043E\u0437\u043C\u043E\u0436\u043D\u043E\u0441\u0442\u0438 \u043F\u0440\u0435\u0434\u043E\u0441\u0442\u0430\u0432\u043B\u0435\u043D\u0438\u044F \u0442\u043E\u0432\u0430\u0440\u0430, \u0434\u0432\u043E\u0439\u043D\u043E\u043C \u0441\u043F\u0438\u0441\u0430\u043D\u0438\u0438 \u043B\u0438\u0431\u043E \u043D\u0435\u0438\u0441\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0438 \u0441\u043E\u0433\u043B\u0430\u0441\u043E\u0432\u0430\u043D\u043D\u043E\u0439 \u0443\u0441\u043B\u0443\u0433\u0438 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u043E\u043C.",
          "\u041A\u0430\u0436\u0434\u043E\u0435 \u0437\u0430\u044F\u0432\u043B\u0435\u043D\u0438\u0435 \u043D\u0430 \u0432\u043E\u0437\u0432\u0440\u0430\u0442 \u0444\u0438\u043A\u0441\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u0432 \u0441\u0438\u0441\u0442\u0435\u043C\u0435, \u0440\u0430\u0441\u0441\u043C\u0430\u0442\u0440\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0435\u043C \u0441 \u043F\u0438\u0441\u044C\u043C\u0435\u043D\u043D\u044B\u043C \u043E\u0431\u043E\u0441\u043D\u043E\u0432\u0430\u043D\u0438\u0435\u043C \u0440\u0435\u0448\u0435\u043D\u0438\u044F \u0438, \u043F\u0440\u0438 \u043E\u0434\u043E\u0431\u0440\u0435\u043D\u0438\u0438, \u0432\u043E\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442\u0441\u044F \u0442\u0435\u043C \u0436\u0435 \u0441\u043F\u043E\u0441\u043E\u0431\u043E\u043C \u043E\u043F\u043B\u0430\u0442\u044B (Robokassa \u0438\u043B\u0438 Telegram Stars)."
        ]
      }
    ]
  },
  {
    slug: "payment-rules",
    title: "\u041F\u0440\u0430\u0432\u0438\u043B\u0430 \u043E\u043F\u043B\u0430\u0442\u044B",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sections: [
      {
        heading: "1. \u0420\u0430\u0437\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \u0441\u043F\u043E\u0441\u043E\u0431\u043E\u0432 \u043E\u043F\u043B\u0430\u0442\u044B",
        paragraphs: [
          "\u041D\u0430 \u0432\u0435\u0431-\u0441\u0430\u0439\u0442\u0435 ARTIKSHOP \u043E\u043F\u043B\u0430\u0442\u0430 \u043E\u0441\u0443\u0449\u0435\u0441\u0442\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u0447\u0435\u0440\u0435\u0437 \u0441\u0435\u0440\u0432\u0438\u0441 Robokassa (\u0440\u0430\u0441\u0447\u0451\u0442 \u0441\u0443\u043C\u043C\u044B \u0438 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0430 \u043F\u043E\u0434\u043F\u0438\u0441\u0438 \u0432\u044B\u043F\u043E\u043B\u043D\u044F\u044E\u0442\u0441\u044F \u0441\u0442\u0440\u043E\u0433\u043E \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0435).",
          "\u0412\u043D\u0443\u0442\u0440\u0438 Telegram Mini App \u0438 \u0431\u043E\u0442\u0430 \u043E\u043F\u043B\u0430\u0442\u0430 \u0446\u0438\u0444\u0440\u043E\u0432\u044B\u0445 \u0442\u043E\u0432\u0430\u0440\u043E\u0432 \u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442\u0441\u044F \u0438\u0441\u043A\u043B\u044E\u0447\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0447\u0435\u0440\u0435\u0437 Telegram Stars (XTR) \u0441 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u043E\u0439 telegram_payment_charge_id \u043D\u0430 \u0438\u0434\u0435\u043C\u043F\u043E\u0442\u0435\u043D\u0442\u043D\u043E\u0441\u0442\u044C."
        ]
      }
    ]
  },
  {
    slug: "contacts",
    title: "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u044B \u0438 \u0440\u0435\u043A\u0432\u0438\u0437\u0438\u0442\u044B \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0430",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sections: [
      {
        heading: "1. \u0421\u0442\u0430\u0442\u0443\u0441 \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0430",
        paragraphs: [
          "\u0421\u0430\u043C\u043E\u0437\u0430\u043D\u044F\u0442\u044B\u0439 (\u043F\u043B\u0430\u0442\u0435\u043B\u044C\u0449\u0438\u043A \u043D\u0430\u043B\u043E\u0433\u0430 \u043D\u0430 \u043F\u0440\u043E\u0444\u0435\u0441\u0441\u0438\u043E\u043D\u0430\u043B\u044C\u043D\u044B\u0439 \u0434\u043E\u0445\u043E\u0434 \u2014 \u041D\u041F\u0414).",
          "\u041A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u044B\u0435 \u0424\u0418\u041E, \u0418\u041D\u041D, \u044D\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u0430\u044F \u043F\u043E\u0447\u0442\u0430 \u0438 Telegram-\u043A\u043E\u043D\u0442\u0430\u043A\u0442 \u043F\u043E\u0434\u0442\u044F\u0433\u0438\u0432\u0430\u044E\u0442\u0441\u044F \u0438\u0437 \u0440\u0430\u0437\u0434\u0435\u043B\u0430 \xAB\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438\xBB \u043F\u0430\u043D\u0435\u043B\u0438 \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430 \u0438 \u043D\u0435 \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442 \u0444\u0438\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0434\u0430\u043D\u043D\u044B\u0445 \u0434\u043E \u0437\u0430\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F."
        ]
      }
    ]
  },
  {
    slug: "claims",
    title: "\u041F\u043E\u0440\u044F\u0434\u043E\u043A \u0440\u0430\u0441\u0441\u043C\u043E\u0442\u0440\u0435\u043D\u0438\u044F \u043F\u0440\u0435\u0442\u0435\u043D\u0437\u0438\u0439",
    updatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sections: [
      {
        heading: "1. \u0414\u043E\u0441\u0443\u0434\u0435\u0431\u043D\u044B\u0439 \u043F\u043E\u0440\u044F\u0434\u043E\u043A",
        paragraphs: [
          "\u041F\u0440\u0435\u0442\u0435\u043D\u0437\u0438\u0438 \u043D\u0430\u043F\u0440\u0430\u0432\u043B\u044F\u044E\u0442\u0441\u044F \u0447\u0435\u0440\u0435\u0437 \u0440\u0430\u0437\u0434\u0435\u043B \xAB\u041F\u043E\u0434\u0434\u0435\u0440\u0436\u043A\u0430\xBB \u0441 \u0443\u043A\u0430\u0437\u0430\u043D\u0438\u0435\u043C \u043D\u043E\u043C\u0435\u0440\u0430 \u0437\u0430\u043A\u0430\u0437\u0430, \u0441\u0443\u0442\u0438 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044F \u0438 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0430\u044E\u0449\u0438\u0445 \u0444\u0430\u0439\u043B\u043E\u0432. \u0421\u0440\u043E\u043A \u043F\u0435\u0440\u0432\u0438\u0447\u043D\u043E\u0433\u043E \u043E\u0442\u0432\u0435\u0442\u0430 \u2014 \u0434\u043E 3 \u0440\u0430\u0431\u043E\u0447\u0438\u0445 \u0434\u043D\u0435\u0439."
        ]
      }
    ]
  }
];
function createEmptyDb() {
  return {
    counters: {
      category: 8,
      product: 0,
      service: 0,
      user: 0,
      order: 1e3,
      payment: 0,
      paymentLog: 0,
      refund: 0,
      receipt: 0,
      serviceTask: 0,
      promocode: 0,
      review: 0,
      notification: 0,
      ticket: 0,
      staff: 1,
      auditLog: 0,
      broadcast: 0
    },
    adminAuth: {
      login: "owner",
      passwordHash: null,
      telegramId: process.env.ADMIN_TELEGRAM_ID || "",
      totpEnabled: false,
      totpSecret: null,
      claimedAt: null
    },
    categories: DEFAULT_CATEGORIES,
    // Strictly ZERO demo products, services, orders, reviews, or fake users
    products: [],
    services: [],
    users: [],
    orders: [],
    payments: [],
    paymentLogs: [],
    refunds: [],
    receipts: [],
    files: [],
    serviceTasks: [],
    promocodes: [],
    reviews: [],
    notifications: [],
    supportTickets: [],
    staff: [
      {
        id: 1,
        name: "\u0412\u043B\u0430\u0434\u0435\u043B\u0435\u0446 ARTIKSHOP",
        login: "owner",
        telegramId: process.env.ADMIN_TELEGRAM_ID || "",
        role: "owner",
        isActive: true,
        lastLoginAt: null,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ],
    auditLogs: [],
    broadcasts: [],
    telegramLinkTokens: [],
    designSettings: {
      brandName: "ARTIKSHOP",
      slogan: "\u0422\u0412\u041E\u0418 \u0412\u041E\u0417\u041C\u041E\u0416\u041D\u041E\u0421\u0422\u0418. \u0422\u0412\u041E\u0419 \u0412\u042B\u0411\u041E\u0420. \u0422\u0412\u041E\u0419 \u0421\u0422\u0418\u041B\u042C.",
      heroTitle: "\u0426\u0438\u0444\u0440\u043E\u0432\u0430\u044F \u0442\u043E\u0447\u043D\u043E\u0441\u0442\u044C \u0432 \u0447\u0438\u0441\u0442\u043E\u043C \u0445\u0440\u043E\u043C\u0435",
      heroDescription: "\u041C\u0430\u0433\u0430\u0437\u0438\u043D \u0446\u0438\u0444\u0440\u043E\u0432\u044B\u0445 \u0442\u043E\u0432\u0430\u0440\u043E\u0432 \u0438 \u0438\u043D\u0434\u0438\u0432\u0438\u0434\u0443\u0430\u043B\u044C\u043D\u044B\u0445 \u0443\u0441\u043B\u0443\u0433 \u043D\u0430\u043F\u0440\u044F\u043C\u0443\u044E \u043E\u0442 \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430. \u041E\u0444\u0438\u0446\u0438\u0430\u043B\u044C\u043D\u044B\u0435 \u0447\u0435\u043A\u0438 \u041D\u041F\u0414, \u043C\u0433\u043D\u043E\u0432\u0435\u043D\u043D\u0430\u044F \u0430\u0432\u0442\u043E\u0432\u044B\u0434\u0430\u0447\u0430 \u0444\u0430\u0439\u043B\u043E\u0432 \u0438 \u043F\u0440\u043E\u0437\u0440\u0430\u0447\u043D\u043E\u0435 \u0441\u043E\u043F\u0440\u043E\u0432\u043E\u0436\u0434\u0435\u043D\u0438\u0435 \u043A\u0430\u0436\u0434\u043E\u0433\u043E \u0437\u0430\u043A\u0430\u0437\u0430.",
      primaryCtaLabel: "\u041E\u0422\u041A\u0420\u042B\u0422\u042C \u041A\u0410\u0422\u0410\u041B\u041E\u0413",
      secondaryCtaLabel: "\u041D\u0410\u0428\u0418 \u0423\u0421\u041B\u0423\u0413\u0418",
      crownGlowEnabled: true,
      showShimmer: true
    },
    settings: {
      siteUrl: process.env.SITE_URL || "https://artikshop.ru",
      supportContact: process.env.ADMIN_TELEGRAM_USERNAME ? `@${process.env.ADMIN_TELEGRAM_USERNAME.replace(/^@/, "")}` : "",
      telegramChannelUrl: process.env.CHANNEL_URL || "",
      requireChannelSub: process.env.REQUIRE_CHANNEL_SUB === "1",
      sellerFullName: "",
      sellerInn: "",
      sellerEmail: "",
      sellerTelegram: process.env.ADMIN_TELEGRAM_USERNAME ? `@${process.env.ADMIN_TELEGRAM_USERNAME.replace(/^@/, "")}` : "",
      npdAnnualLimitRub: Number(process.env.NPD_ANNUAL_LIMIT) || 24e5,
      autoConfirmDays: 7,
      notifySound: true,
      notifyTelegram: true,
      robokassaTestMode: process.env.ROBOKASSA_TEST !== "0",
      ownerTelegramId: process.env.ADMIN_TELEGRAM_ID || "",
      starsRateRub: 1.7
    },
    legalPages: DEFAULT_LEGAL_PAGES
  };
}
function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}
var cachedDb = null;
function getDb() {
  if (cachedDb) return cachedDb;
  ensureDirs();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, "utf8");
      const parsed = JSON.parse(raw);
      const base = createEmptyDb();
      cachedDb = {
        ...base,
        ...parsed,
        counters: { ...base.counters, ...parsed.counters || {} },
        adminAuth: { ...base.adminAuth, ...parsed.adminAuth || {} },
        designSettings: { ...base.designSettings, ...parsed.designSettings || {} },
        settings: { ...base.settings, ...parsed.settings || {} },
        legalPages: parsed.legalPages?.length ? parsed.legalPages : base.legalPages,
        categories: parsed.categories?.length ? parsed.categories : base.categories
      };
      return cachedDb;
    } catch {
      cachedDb = createEmptyDb();
      saveDb();
      return cachedDb;
    }
  }
  cachedDb = createEmptyDb();
  saveDb();
  return cachedDb;
}
function saveDb() {
  ensureDirs();
  if (!cachedDb) return;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(cachedDb, null, 2), "utf8");
  fs.renameSync(tmpPath, DB_PATH);
}
function nextId(entity) {
  const db = getDb();
  const next = (db.counters[entity] || 0) + 1;
  db.counters[entity] = next;
  return next;
}
function writeAuditLog(actor, role, action, entity, description, ip = "local") {
  const db = getDb();
  db.auditLogs.unshift({
    id: nextId("auditLog"),
    actor,
    role,
    action,
    entity,
    description,
    ip,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (db.auditLogs.length > 2e3) {
    db.auditLogs.length = 2e3;
  }
  saveDb();
}
function addNotification(audience, eventType, title, body, buyerUserId) {
  const db = getDb();
  db.notifications.unshift({
    id: nextId("notification"),
    audience,
    buyerUserId: buyerUserId ?? null,
    eventType,
    title,
    body,
    isRead: false,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  if (db.notifications.length > 1e3) {
    db.notifications.length = 1e3;
  }
  saveDb();
}
function getPublicSettings() {
  const db = getDb();
  return {
    ...db.settings,
    robokassaConfigured: Boolean(
      process.env.ROBOKASSA_LOGIN && process.env.ROBOKASSA_PASS1 && process.env.ROBOKASSA_PASS2
    ),
    botConfigured: Boolean(process.env.BOT_TOKEN)
  };
}

// server/security.ts
import crypto from "crypto";
var SCRYPT_KEYLEN = 64;
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, keyBuf.length);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}
function safeEqual(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
function generateToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}
function signRobokassaPayment(login, outSum, invId, password1) {
  const raw = `${login}:${outSum}:${invId}:${password1}`;
  return crypto.createHash("md5").update(raw, "utf8").digest("hex").toLowerCase();
}
function verifyRobokassaResult(outSum, invId, password2, incomingSignature) {
  const expected = crypto.createHash("md5").update(`${outSum}:${invId}:${password2}`, "utf8").digest("hex").toLowerCase();
  return safeEqual(expected, String(incomingSignature || "").trim().toLowerCase());
}
var BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function generateTotpSecret(byteLength = 20) {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < bytes.length; i++) {
    value = value << 8 | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[value >>> bits - 5 & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[value << 5 - bits & 31];
  }
  return output;
}
function base32Decode(input) {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = value << 5 | idx;
    bits += 5;
    if (bits >= 8) {
      out.push(value >>> bits - 8 & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
function generateTotpCode(secret, counterStep) {
  const key = base32Decode(secret);
  const buffer = Buffer.alloc(8);
  let tmp = counterStep;
  for (let i = 7; i >= 0; i--) {
    buffer[i] = tmp & 255;
    tmp = Math.floor(tmp / 256);
  }
  const hmac = crypto.createHmac("sha1", key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 15;
  const code = (hmac[offset] & 127) << 24 | (hmac[offset + 1] & 255) << 16 | (hmac[offset + 2] & 255) << 8 | hmac[offset + 3] & 255;
  return String(code % 1e6).padStart(6, "0");
}
function verifyTotp(secret, token, window = 1) {
  const normalized = String(token || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;
  const currentStep = Math.floor(Date.now() / 1e3 / 30);
  for (let w = -window; w <= window; w++) {
    const expected = generateTotpCode(secret, currentStep + w);
    if (safeEqual(expected, normalized)) return true;
  }
  return false;
}
function buildOtpAuthUri(secret, accountLabel, issuer = "ARTIKSHOP") {
  const label = encodeURIComponent(`${issuer}:${accountLabel}`);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}
var rateBuckets = /* @__PURE__ */ new Map();
function checkRateLimit(key, maxRequests, windowMs) {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.ceil((existing.resetAt - now) / 1e3) };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
function sanitizeHttpUrl(url) {
  const trimmed = String(url || "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}
function csvEscape(value) {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

// server/vpsBlueprint.ts
import fs2 from "fs";
import path2 from "path";
var PY_PROJECT_DIR = path2.resolve(process.cwd(), "artikshop_py");
function detectLanguage(filePath) {
  const ext = path2.extname(filePath).toLowerCase();
  if (ext === ".py") return "python";
  if (ext === ".sql") return "sql";
  if (ext === ".html") return "html";
  if (ext === ".css") return "css";
  if (ext === ".js") return "javascript";
  if (ext === ".svg") return "xml";
  if (ext === ".md") return "markdown";
  if (ext === ".service" || ext === ".example") return "ini";
  return "text";
}
function detectCategory(relPath) {
  if (relPath.startsWith("migrations/")) return "\u0411\u0430\u0437\u0430 \u0434\u0430\u043D\u043D\u044B\u0445";
  if (relPath.startsWith("templates/")) return "\u0428\u0430\u0431\u043B\u043E\u043D\u044B Jinja2";
  if (relPath.startsWith("static/")) return "\u0421\u0442\u0430\u0442\u0438\u043A\u0430 CSS/JS/SVG";
  if (relPath.startsWith("deploy/")) return "Systemd / Caddy";
  if (relPath.endsWith(".py")) return "Python / FastAPI / aiogram 3";
  return "\u041A\u043E\u043D\u0444\u0438\u0433\u0443\u0440\u0430\u0446\u0438\u044F";
}
function collectFiles(dir, root, out) {
  if (!fs2.existsSync(dir)) return;
  for (const entry of fs2.readdirSync(dir, { withFileTypes: true })) {
    const full = path2.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, root, out);
    } else if (entry.isFile()) {
      const rel = path2.relative(root, full).replace(/\\/g, "/");
      out.push({
        path: rel,
        language: detectLanguage(rel),
        category: detectCategory(rel),
        description: `\u0424\u0430\u0439\u043B ${rel} \u043F\u0440\u043E\u0435\u043A\u0442\u0430 ARTIKSHOP (/opt/artikshop)`,
        content: fs2.readFileSync(full, "utf8")
      });
    }
  }
}
function getVpsBlueprintFiles() {
  const files = [];
  collectFiles(PY_PROJECT_DIR, PY_PROJECT_DIR, files);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

// server.ts
dotenv.config();
var app = express();
app.disable("x-powered-by");
app.set("trust proxy", true);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
var SESSION_TTL_MS = 8 * 60 * 60 * 1e3;
var adminSessions = /* @__PURE__ */ new Map();
if (!fs3.existsSync(UPLOADS_DIR)) {
  fs3.mkdirSync(UPLOADS_DIR, { recursive: true });
}
var ALLOWED_IMAGE_EXT = /* @__PURE__ */ new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
var ALLOWED_FILE_EXT = /* @__PURE__ */ new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".pdf",
  ".zip",
  ".rar",
  ".7z",
  ".txt",
  ".json",
  ".psd",
  ".fig",
  ".mp4",
  ".mov",
  ".svg",
  ".doc",
  ".docx"
]);
var upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = path3.extname(file.originalname || "").toLowerCase();
      const safeExt = ALLOWED_FILE_EXT.has(ext) ? ext : ".bin";
      cb(null, `${crypto2.randomUUID()}${safeExt}`);
    }
  }),
  limits: { fileSize: 25 * 1024 * 1024 }
});
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}
function getBearerToken(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();
  return "";
}
function requireAdmin(req, res, next) {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "\u0422\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0430\u0432\u0442\u043E\u0440\u0438\u0437\u0430\u0446\u0438\u044F \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430." });
    return;
  }
  const session = adminSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    adminSessions.delete(token);
    res.status(401).json({ error: "\u0421\u0435\u0441\u0441\u0438\u044F \u0438\u0441\u0442\u0435\u043A\u043B\u0430. \u0412\u043E\u0439\u0434\u0438\u0442\u0435 \u0441\u043D\u043E\u0432\u0430." });
    return;
  }
  req.adminSession = session;
  next();
}
function getAdminSession(req) {
  return req.adminSession;
}
function isEnvAdminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
}
function calculateOrderPrices(rawItems, promocodeRaw) {
  const db = getDb();
  const items = [];
  let subtotalRub = 0;
  let totalStars = 0;
  for (const entry of rawItems) {
    const qty = Math.max(1, Math.min(99, Math.floor(entry.quantity || 1)));
    if (entry.type === "product") {
      const product = db.products.find((p) => p.id === entry.refId && p.status === "published");
      if (!product) return { items: [], subtotalRub: 0, discountRub: 0, totalRub: 0, totalStars: 0, appliedPromo: null, error: "\u0422\u043E\u0432\u0430\u0440 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0438\u043B\u0438 \u0441\u043D\u044F\u0442 \u0441 \u043F\u0443\u0431\u043B\u0438\u043A\u0430\u0446\u0438\u0438." };
      if (product.stock !== null && product.stock < qty) {
        return { items: [], subtotalRub: 0, discountRub: 0, totalRub: 0, totalStars: 0, appliedPromo: null, error: `\u041D\u0435\u0434\u043E\u0441\u0442\u0430\u0442\u043E\u0447\u043D\u043E \u043E\u0441\u0442\u0430\u0442\u043A\u0430 \u0434\u043B\u044F \xAB${product.title}\xBB.` };
      }
      const stars = product.priceStars > 0 ? product.priceStars : Math.max(1, Math.ceil(product.priceRub / (db.settings.starsRateRub || 1.7)));
      items.push({
        type: "product",
        refId: product.id,
        title: product.title,
        unitPriceRub: product.priceRub,
        unitPriceStars: stars,
        quantity: qty
      });
      subtotalRub += product.priceRub * qty;
      totalStars += stars * qty;
    } else {
      const svc = db.services.find((s) => s.id === entry.refId && s.status === "published");
      if (!svc) return { items: [], subtotalRub: 0, discountRub: 0, totalRub: 0, totalStars: 0, appliedPromo: null, error: "\u0423\u0441\u043B\u0443\u0433\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430 \u0438\u043B\u0438 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430." };
      if (!svc.acceptingOrders) {
        return { items: [], subtotalRub: 0, discountRub: 0, totalRub: 0, totalStars: 0, appliedPromo: null, error: `\u041F\u0440\u0438\u0451\u043C \u0437\u0430\u043A\u0430\u0437\u043E\u0432 \u043F\u043E \u0443\u0441\u043B\u0443\u0433\u0435 \xAB${svc.title}\xBB \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u043F\u0440\u0438\u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D.` };
      }
      const stars = svc.priceStars > 0 ? svc.priceStars : Math.max(1, Math.ceil(svc.priceRub / (db.settings.starsRateRub || 1.7)));
      items.push({
        type: "service",
        refId: svc.id,
        title: svc.title,
        unitPriceRub: svc.priceRub,
        unitPriceStars: stars,
        quantity: 1
      });
      subtotalRub += svc.priceRub;
      totalStars += stars;
    }
  }
  let discountRub = 0;
  let appliedPromo = null;
  if (promocodeRaw && promocodeRaw.trim()) {
    const code = promocodeRaw.trim().toUpperCase();
    const promo = db.promocodes.find((p) => p.code.toUpperCase() === code && p.isActive);
    if (!promo) {
      return { items, subtotalRub, discountRub: 0, totalRub: subtotalRub, totalStars, appliedPromo: null, error: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0438\u043B\u0438 \u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D." };
    }
    if (promo.expiresAt && new Date(promo.expiresAt).getTime() < Date.now()) {
      return { items, subtotalRub, discountRub: 0, totalRub: subtotalRub, totalStars, appliedPromo: null, error: "\u0421\u0440\u043E\u043A \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044F \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430 \u0438\u0441\u0442\u0451\u043A." };
    }
    if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
      return { items, subtotalRub, discountRub: 0, totalRub: subtotalRub, totalStars, appliedPromo: null, error: "\u041B\u0438\u043C\u0438\u0442 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0439 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430 \u0438\u0441\u0447\u0435\u0440\u043F\u0430\u043D." };
    }
    const eligibleSubtotal = promo.productIds.length === 0 ? subtotalRub : items.filter((i) => i.type === "product" && promo.productIds.includes(i.refId)).reduce((acc, i) => acc + i.unitPriceRub * i.quantity, 0);
    if (eligibleSubtotal <= 0) {
      return { items, subtotalRub, discountRub: 0, totalRub: subtotalRub, totalStars, appliedPromo: null, error: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u043D\u0435 \u043F\u0440\u0438\u043C\u0435\u043D\u0438\u043C \u043A \u0432\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u043C \u043F\u043E\u0437\u0438\u0446\u0438\u044F\u043C." };
    }
    discountRub = promo.discountType === "percent" ? Math.min(eligibleSubtotal, Math.round(eligibleSubtotal * promo.value / 100)) : Math.min(eligibleSubtotal, promo.value);
    appliedPromo = promo.code;
  }
  const totalRub = Math.max(0, Math.round((subtotalRub - discountRub) * 100) / 100);
  const ratio = subtotalRub > 0 ? totalRub / subtotalRub : 1;
  const finalStars = Math.max(1, Math.round(totalStars * ratio));
  return {
    items,
    subtotalRub: Math.round(subtotalRub * 100) / 100,
    discountRub: Math.round(discountRub * 100) / 100,
    totalRub,
    totalStars: totalRub === 0 ? 0 : finalStars,
    appliedPromo
  };
}
function fulfillOrderPaid(order, provider, chargeId, ip) {
  const db = getDb();
  if (["paid", "delivered", "confirmed", "refunded"].includes(order.status)) {
    return;
  }
  order.status = "paid";
  order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  db.payments.unshift({
    id: nextId("payment"),
    orderId: order.id,
    provider,
    transactionId: chargeId,
    amountRub: order.totalRub,
    amountStars: order.totalStars,
    feeRub: 0,
    status: "success",
    refundAmountRub: 0,
    rawSummary: provider === "robokassa" ? "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D\u043D\u044B\u0439 \u043F\u043B\u0430\u0442\u0451\u0436 Robokassa" : "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D\u043D\u044B\u0439 \u043F\u043B\u0430\u0442\u0451\u0436 Telegram Stars",
    verifiedSignature: true,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  const year = (/* @__PURE__ */ new Date()).getFullYear();
  const usedYear = db.receipts.filter((r) => r.status === "issued" && new Date(r.createdAt).getFullYear() === year).reduce((sum, r) => sum + r.amountRub, 0);
  const exceedsLimit = usedYear + order.totalRub > db.settings.npdAnnualLimitRub;
  db.receipts.unshift({
    id: nextId("receipt"),
    orderId: order.id,
    amountRub: order.totalRub,
    itemName: order.items.map((i) => i.title).join(", ").slice(0, 180) || `\u0417\u0430\u043A\u0430\u0437 #${order.id}`,
    status: exceedsLimit ? "error" : "pending",
    receiptNumber: null,
    provider: "robochecks_smz",
    errorText: exceedsLimit ? "\u041F\u0440\u0435\u0432\u044B\u0448\u0435\u043D\u0438\u0435 \u0433\u043E\u0434\u043E\u0432\u043E\u0433\u043E \u043B\u0438\u043C\u0438\u0442\u0430 \u041D\u041F\u0414 2 400 000 \u20BD" : null,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  let hasProducts = false;
  let hasServices = false;
  for (const item of order.items) {
    if (item.type === "product") {
      hasProducts = true;
      const product = db.products.find((p) => p.id === item.refId);
      if (product) {
        if (product.stock !== null) {
          product.stock = Math.max(0, product.stock - item.quantity);
        }
        if (product.digitalFileId) {
          order.downloadTokens.push({
            token: generateToken(24),
            productId: product.id,
            fileName: product.digitalFileName || "digital-file",
            expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1e3).toISOString(),
            downloadedAt: null,
            downloadCount: 0
          });
        }
      }
    } else {
      hasServices = true;
      db.serviceTasks.unshift({
        id: nextId("serviceTask"),
        orderId: order.id,
        serviceId: item.refId,
        serviceTitle: item.title,
        buyerName: order.buyerName,
        buyerTelegramId: order.buyerTelegramId,
        status: "new",
        brief: order.comment || "\u0411\u0435\u0437 \u0434\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0433\u043E \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u044F",
        comments: [],
        resultFileId: null,
        resultFileName: null,
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
  }
  if (hasProducts && !hasServices && order.downloadTokens.length > 0) {
    order.status = "delivered";
  } else if (hasServices) {
    order.status = "processing";
  }
  addNotification("admin", "payment_success", `\u041E\u043F\u043B\u0430\u0442\u0430 \u0437\u0430\u043A\u0430\u0437\u0430 #${order.id}`, `${order.buyerName} \u043E\u043F\u043B\u0430\u0442\u0438\u043B ${order.totalRub} \u20BD (${provider}).`);
  addNotification("buyer", "order_paid", `\u0417\u0430\u043A\u0430\u0437 #${order.id} \u043E\u043F\u043B\u0430\u0447\u0435\u043D`, hasServices ? "\u041E\u0436\u0438\u0434\u0430\u0439\u0442\u0435, \u043F\u0440\u043E\u0434\u0430\u0432\u0435\u0446 \u043E\u0442\u0432\u0435\u0442\u0438\u0442 \u0438 \u043F\u0440\u0438\u0441\u0442\u0443\u043F\u0438\u0442 \u043A \u0443\u0441\u043B\u0443\u0433\u0435." : "\u0424\u0430\u0439\u043B\u044B \u0430\u0432\u0442\u043E\u0432\u044B\u0434\u0430\u0447\u0438 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B \u0432 \u0437\u0430\u043A\u0430\u0437\u0435.", order.buyerUserId);
  writeAuditLog(provider, "system", "payment_confirmed", `order:${order.id}`, `\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D \u043F\u043B\u0430\u0442\u0451\u0436 ${order.totalRub} \u20BD`, ip);
  saveDb();
}
app.get("/robots.txt", (_req, res) => {
  res.type("text/plain").send("User-agent: *\nDisallow: /admin\nDisallow: /api/download/\nDisallow: /api/admin/\n");
});
app.get("/api/public/bootstrap", (_req, res) => {
  const db = getDb();
  const categories = [...db.categories].filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const products = db.products.filter((p) => p.status === "published").map(({ digitalFileId: _hidden, ...pub }) => ({
    ...pub,
    hasDigitalFile: Boolean(_hidden)
  }));
  const services = db.services.filter((s) => s.status === "published");
  res.json({
    design: db.designSettings,
    settings: getPublicSettings(),
    categories,
    products,
    services,
    legalPages: db.legalPages,
    stats: {
      productsCount: products.length,
      servicesCount: services.length,
      categoriesCount: categories.length
    }
  });
});
app.get("/api/public/products/:id", (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const product = db.products.find((p) => p.id === id && p.status === "published");
  if (!product) {
    res.status(404).json({ error: "\u0422\u043E\u0432\u0430\u0440 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  const { digitalFileId, ...pub } = product;
  const reviews = db.reviews.filter((r) => r.productId === id && !r.isHidden);
  res.json({ product: { ...pub, hasDigitalFile: Boolean(digitalFileId) }, reviews });
});
app.get("/api/uploads/:fileId", (req, res) => {
  const db = getDb();
  const fileRec = db.files.find((f) => f.id === req.params.fileId && f.visibility === "public_image");
  if (!fileRec) {
    res.status(404).json({ error: "\u0424\u0430\u0439\u043B \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  const resolved = path3.resolve(UPLOADS_DIR, path3.basename(fileRec.storedName));
  if (!resolved.startsWith(UPLOADS_DIR + path3.sep) || !fs3.existsSync(resolved)) {
    res.status(404).json({ error: "\u0424\u0430\u0439\u043B \u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0443\u0435\u0442." });
    return;
  }
  res.setHeader("Content-Type", fileRec.mimeType);
  res.sendFile(resolved);
});
app.get("/api/download/:token", (req, res) => {
  const db = getDb();
  const token = String(req.params.token || "");
  const order = db.orders.find((o) => o.downloadTokens.some((t) => t.token === token));
  if (!order) {
    res.status(404).json({ error: "\u0421\u0441\u044B\u043B\u043A\u0430 \u0432\u044B\u0434\u0430\u0447\u0438 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430." });
    return;
  }
  const entry = order.downloadTokens.find((t) => t.token === token);
  if (new Date(entry.expiresAt).getTime() < Date.now()) {
    res.status(410).json({ error: "\u0421\u0440\u043E\u043A \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044F \u0441\u0441\u044B\u043B\u043A\u0438 \u0438\u0441\u0442\u0451\u043A." });
    return;
  }
  const product = db.products.find((p) => p.id === entry.productId);
  if (!product || !product.digitalFileId) {
    res.status(404).json({ error: "\u0426\u0438\u0444\u0440\u043E\u0432\u043E\u0439 \u0444\u0430\u0439\u043B \u043D\u0435 \u043F\u0440\u0438\u0432\u044F\u0437\u0430\u043D." });
    return;
  }
  const fileRec = db.files.find((f) => f.id === product.digitalFileId);
  if (!fileRec) {
    res.status(404).json({ error: "\u0424\u0430\u0439\u043B \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0432 \u0445\u0440\u0430\u043D\u0438\u043B\u0438\u0449\u0435." });
    return;
  }
  const resolved = path3.resolve(UPLOADS_DIR, path3.basename(fileRec.storedName));
  if (!resolved.startsWith(UPLOADS_DIR + path3.sep) || !fs3.existsSync(resolved)) {
    res.status(404).json({ error: "\u0424\u0430\u0439\u043B \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u043D\u0430 \u0434\u0438\u0441\u043A\u0435." });
    return;
  }
  entry.downloadCount += 1;
  entry.downloadedAt = entry.downloadedAt || (/* @__PURE__ */ new Date()).toISOString();
  saveDb();
  res.download(resolved, fileRec.originalName);
});
app.post("/api/cart/apply-promo", (req, res) => {
  const schema = z.object({
    items: z.array(z.object({ type: z.enum(["product", "service"]), refId: z.number().int().positive(), quantity: z.number().int().min(1).max(99) })),
    promocode: z.string().max(64).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "\u041D\u0435\u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u043A\u043E\u0440\u0437\u0438\u043D\u044B." });
    return;
  }
  const calc = calculateOrderPrices(parsed.data.items, parsed.data.promocode);
  if (calc.error) {
    res.status(400).json({ error: calc.error });
    return;
  }
  res.json(calc);
});
app.post("/api/orders", (req, res) => {
  const ip = getClientIp(req);
  const schema = z.object({
    buyerName: z.string().trim().min(2).max(120),
    buyerEmail: z.string().trim().email("\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u044B\u0439 email."),
    buyerTelegramId: z.string().trim().max(40).optional().default(""),
    comment: z.string().trim().max(1500).optional().default(""),
    promocode: z.string().trim().max(64).optional().default(""),
    paymentMethod: z.enum(["robokassa", "stars"]),
    acceptedOffer: z.literal(true, { message: "\u041D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E \u043F\u0440\u0438\u043D\u044F\u0442\u044C \u0443\u0441\u043B\u043E\u0432\u0438\u044F \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u043E\u0439 \u043E\u0444\u0435\u0440\u0442\u044B." }),
    items: z.array(z.object({ type: z.enum(["product", "service"]), refId: z.number().int().positive(), quantity: z.number().int().min(1).max(99) })).min(1)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u0437\u0430\u043A\u0430\u0437\u0430." });
    return;
  }
  const db = getDb();
  const normalizedEmail = parsed.data.buyerEmail.toLowerCase();
  let buyer = db.users.find((u) => u.email.toLowerCase() === normalizedEmail || parsed.data.buyerTelegramId && u.telegramId === parsed.data.buyerTelegramId);
  if (buyer?.isBanned) {
    res.status(403).json({ error: `\u0414\u043E\u0441\u0442\u0443\u043F \u043E\u0433\u0440\u0430\u043D\u0438\u0447\u0435\u043D. \u041F\u0440\u0438\u0447\u0438\u043D\u0430: ${buyer.banReason || "\u043D\u0430\u0440\u0443\u0448\u0435\u043D\u0438\u0435 \u043F\u0440\u0430\u0432\u0438\u043B"}.` });
    return;
  }
  const calc = calculateOrderPrices(parsed.data.items, parsed.data.promocode);
  if (calc.error) {
    res.status(400).json({ error: calc.error });
    return;
  }
  if (!buyer) {
    buyer = {
      id: nextId("user"),
      name: parsed.data.buyerName,
      email: normalizedEmail,
      telegramId: parsed.data.buyerTelegramId || null,
      telegramUsername: null,
      acceptedTermsAt: (/* @__PURE__ */ new Date()).toISOString(),
      isBanned: false,
      banReason: null,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    db.users.unshift(buyer);
  } else {
    buyer.name = parsed.data.buyerName;
    if (parsed.data.buyerTelegramId) buyer.telegramId = parsed.data.buyerTelegramId;
  }
  if (calc.appliedPromo) {
    const promo = db.promocodes.find((p) => p.code === calc.appliedPromo);
    if (promo) promo.usedCount += 1;
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const order = {
    id: nextId("order"),
    buyerUserId: buyer.id,
    buyerName: buyer.name,
    buyerEmail: buyer.email,
    buyerTelegramId: buyer.telegramId,
    items: calc.items,
    subtotalRub: calc.subtotalRub,
    discountRub: calc.discountRub,
    totalRub: calc.totalRub,
    totalStars: calc.totalStars,
    promocode: calc.appliedPromo,
    paymentMethod: parsed.data.paymentMethod,
    status: "pending",
    acceptedOfferAt: now,
    acceptedIp: ip,
    comment: parsed.data.comment,
    downloadTokens: [],
    confirmedAt: null,
    disputeReason: null,
    createdAt: now,
    updatedAt: now
  };
  db.orders.unshift(order);
  let paymentUrl = null;
  let paymentNote = "";
  if (order.paymentMethod === "robokassa") {
    const rkLogin = process.env.ROBOKASSA_LOGIN || "";
    const rkPass1 = process.env.ROBOKASSA_PASS1 || "";
    if (rkLogin && rkPass1) {
      const outSum = order.totalRub.toFixed(2);
      const sig = signRobokassaPayment(rkLogin, outSum, order.id, rkPass1);
      const params = new URLSearchParams({
        MerchantLogin: rkLogin,
        OutSum: outSum,
        InvId: String(order.id),
        Description: `\u0417\u0430\u043A\u0430\u0437 #${order.id} ARTIKSHOP`,
        SignatureValue: sig,
        IsTest: process.env.ROBOKASSA_TEST === "0" ? "0" : "1"
      });
      paymentUrl = `https://auth.robokassa.ru/Merchant/Index.aspx?${params.toString()}`;
    } else {
      paymentNote = "\u0421\u0435\u043A\u0440\u0435\u0442\u044B Robokassa \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u044B \u0432 \u043E\u043A\u0440\u0443\u0436\u0435\u043D\u0438\u0438 \u043F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0430 \u2014 \u0437\u0430\u043A\u0430\u0437 \u0441\u043E\u0437\u0434\u0430\u043D \u0438 \u043E\u0436\u0438\u0434\u0430\u0435\u0442 \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u044F \u0431\u043E\u0435\u0432\u044B\u0445 \u043A\u043B\u044E\u0447\u0435\u0439 \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0435.";
    }
  } else {
    paymentNote = "\u041E\u043F\u043B\u0430\u0442\u0430 Telegram Stars (XTR) \u0438\u043D\u0438\u0446\u0438\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u0431\u043E\u0442\u043E\u043C aiogram 3 \u0432\u043D\u0443\u0442\u0440\u0438 Telegram Mini App.";
  }
  addNotification("admin", "new_order", `\u041D\u043E\u0432\u044B\u0439 \u0437\u0430\u043A\u0430\u0437 #${order.id}`, `${order.buyerName} \u043E\u0444\u043E\u0440\u043C\u0438\u043B \u0437\u0430\u043A\u0430\u0437 \u043D\u0430 ${order.totalRub} \u20BD (${order.paymentMethod}).`);
  writeAuditLog(order.buyerEmail, "buyer", "order_created", `order:${order.id}`, `\u0421\u043E\u0437\u0434\u0430\u043D \u0437\u0430\u043A\u0430\u0437 \u043D\u0430 ${order.totalRub} \u20BD`, ip);
  saveDb();
  res.status(201).json({ order, paymentUrl, paymentNote });
});
app.get("/api/orders/:id", (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "\u0417\u0430\u043A\u0430\u0437 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  const receipt = db.receipts.find((r) => r.orderId === id) || null;
  const tasks = db.serviceTasks.filter((t) => t.orderId === id);
  res.json({ order, receipt, serviceTasks: tasks });
});
app.post("/api/orders/:id/confirm", (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "\u0417\u0430\u043A\u0430\u0437 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  if (!["paid", "ready", "delivered", "processing", "in_progress"].includes(order.status)) {
    res.status(400).json({ error: "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044C \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u0435 \u043C\u043E\u0436\u043D\u043E \u0442\u043E\u043B\u044C\u043A\u043E \u043F\u043E\u0441\u043B\u0435 \u043E\u043F\u043B\u0430\u0442\u044B." });
    return;
  }
  order.status = "confirmed";
  order.confirmedAt = (/* @__PURE__ */ new Date()).toISOString();
  order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  addNotification("admin", "order_confirmed", `\u041F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u0435 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u043E #${order.id}`, `${order.buyerName} \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u043B \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u0435 \u0437\u0430\u043A\u0430\u0437\u0430.`);
  saveDb();
  res.json({ order });
});
app.post("/api/orders/:id/dispute", (req, res) => {
  const id = Number(req.params.id);
  const reason = String(req.body?.reason || "").trim().slice(0, 1e3);
  if (reason.length < 5) {
    res.status(400).json({ error: "\u041E\u043F\u0438\u0448\u0438\u0442\u0435 \u043F\u0440\u0438\u0447\u0438\u043D\u0443 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044F (\u043C\u0438\u043D\u0438\u043C\u0443\u043C 5 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432)." });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "\u0417\u0430\u043A\u0430\u0437 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  order.status = "dispute";
  order.disputeReason = reason;
  order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  addNotification("admin", "order_dispute", `\u0421\u043F\u043E\u0440 \u043F\u043E \u0437\u0430\u043A\u0430\u0437\u0443 #${order.id}`, reason);
  saveDb();
  res.json({ order });
});
app.post("/api/orders/:id/refund-request", (req, res) => {
  const id = Number(req.params.id);
  const reason = String(req.body?.reason || "").trim().slice(0, 1e3);
  if (reason.length < 5) {
    res.status(400).json({ error: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043F\u0440\u0438\u0447\u0438\u043D\u0443 \u0432\u043E\u0437\u0432\u0440\u0430\u0442\u0430." });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "\u0417\u0430\u043A\u0430\u0437 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  const refund = {
    id: nextId("refund"),
    orderId: order.id,
    buyerName: order.buyerName,
    amountRub: order.totalRub,
    amountStars: order.totalStars,
    provider: order.paymentMethod,
    reason,
    status: "requested",
    resolutionComment: "",
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.refunds.unshift(refund);
  addNotification("admin", "refund_request", `\u0417\u0430\u043F\u0440\u043E\u0441 \u0432\u043E\u0437\u0432\u0440\u0430\u0442\u0430 #${order.id}`, `${order.buyerName}: ${reason}`);
  saveDb();
  res.status(201).json({ refund });
});
app.post("/api/orders/:id/review", (req, res) => {
  const id = Number(req.params.id);
  const schema = z.object({
    productId: z.number().int().positive(),
    rating: z.number().int().min(1).max(5),
    text: z.string().trim().min(5).max(1e3)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043E\u0446\u0435\u043D\u043A\u0443 \u0438 \u0442\u0435\u043A\u0441\u0442 \u043E\u0442\u0437\u044B\u0432\u0430." });
    return;
  }
  const db = getDb();
  const order = db.orders.find((o) => o.id === id && ["delivered", "confirmed", "paid"].includes(o.status));
  if (!order) {
    res.status(400).json({ error: "\u041E\u0442\u0437\u044B\u0432 \u043C\u043E\u0436\u043D\u043E \u043E\u0441\u0442\u0430\u0432\u0438\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u043A \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u043D\u043E\u043C\u0443 \u0437\u0430\u043A\u0430\u0437\u0443." });
    return;
  }
  const review = {
    id: nextId("review"),
    orderId: order.id,
    productId: parsed.data.productId,
    buyerName: order.buyerName,
    rating: parsed.data.rating,
    text: parsed.data.text,
    adminReply: null,
    isHidden: false,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.reviews.unshift(review);
  saveDb();
  res.status(201).json({ review });
});
app.post("/robokassa/result", (req, res) => {
  const ip = getClientIp(req);
  const outSum = String(req.body?.OutSum || "");
  const invId = String(req.body?.InvId || "");
  const signature = String(req.body?.SignatureValue || "");
  const pass2 = process.env.ROBOKASSA_PASS2 || "";
  const db = getDb();
  const orderId = /^\d+$/.test(invId) ? Number(invId) : null;
  const valid = Boolean(pass2) && verifyRobokassaResult(outSum, invId, pass2, signature);
  db.paymentLogs.unshift({
    id: nextId("paymentLog"),
    provider: "robokassa",
    orderId,
    payload: { OutSum: outSum, InvId: invId },
    signatureValid: valid,
    resultText: valid ? "signature_verified" : "invalid_signature",
    ip,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  });
  saveDb();
  if (!valid || orderId === null) {
    res.status(400).type("text/plain").send("bad sign");
    return;
  }
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    res.status(404).type("text/plain").send("order not found");
    return;
  }
  if (Math.abs(order.totalRub - Number(outSum)) > 0.01) {
    res.status(400).type("text/plain").send("amount mismatch");
    return;
  }
  fulfillOrderPaid(order, "robokassa", `rk-${orderId}`, ip);
  res.type("text/plain").send(`OK${invId}`);
});
app.post("/api/buyer/lookup", (req, res) => {
  const query = String(req.body?.query || "").trim().toLowerCase();
  if (!query || query.length < 3) {
    res.status(400).json({ error: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 email \u0438\u043B\u0438 Telegram ID." });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === query || u.telegramId && u.telegramId.toLowerCase() === query);
  if (!user) {
    res.json({ user: null, orders: [], serviceTasks: [], tickets: [], notifications: [] });
    return;
  }
  const orders = db.orders.filter((o) => o.buyerUserId === user.id);
  const serviceTasks = db.serviceTasks.filter((t) => orders.some((o) => o.id === t.orderId));
  const tickets = db.supportTickets.filter((t) => t.buyerUserId === user.id || t.buyerContact.toLowerCase() === user.email.toLowerCase());
  const notifications = db.notifications.filter((n) => n.audience === "buyer" && n.buyerUserId === user.id);
  res.json({ user, orders, serviceTasks, tickets, notifications });
});
app.post("/api/telegram/link-token", (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    res.status(404).json({ error: "\u0421\u043D\u0430\u0447\u0430\u043B\u0430 \u043E\u0444\u043E\u0440\u043C\u0438\u0442\u0435 \u0437\u0430\u043A\u0430\u0437 \u0441 \u044D\u0442\u0438\u043C email, \u0447\u0442\u043E\u0431\u044B \u0441\u043E\u0437\u0434\u0430\u0442\u044C \u043F\u0440\u043E\u0444\u0438\u043B\u044C." });
    return;
  }
  const token = generateToken(16);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1e3).toISOString();
  db.telegramLinkTokens = db.telegramLinkTokens.filter((t) => t.userId !== user.id);
  db.telegramLinkTokens.push({ token, userId: user.id, expiresAt });
  saveDb();
  res.json({ token, expiresAt });
});
app.post("/api/support/tickets", upload.single("attachment"), (req, res) => {
  const schema = z.object({
    buyerName: z.string().trim().min(2).max(120),
    buyerContact: z.string().trim().min(3).max(160),
    orderId: z.string().optional(),
    subject: z.string().trim().min(3).max(160),
    message: z.string().trim().min(5).max(2500)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "\u0417\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0442\u0435\u043C\u0443, \u043A\u043E\u043D\u0442\u0430\u043A\u0442 \u0438 \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u044F." });
    return;
  }
  const db = getDb();
  let attachmentName = null;
  if (req.file) {
    const fileId = crypto2.randomUUID();
    db.files.unshift({
      id: fileId,
      originalName: path3.basename(req.file.originalname || "attachment"),
      storedName: req.file.filename,
      mimeType: req.file.mimetype || "application/octet-stream",
      sizeBytes: req.file.size,
      visibility: "support_attachment",
      linkedProductId: null,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    attachmentName = path3.basename(req.file.originalname || "attachment");
  }
  const buyer = db.users.find((u) => u.email.toLowerCase() === parsed.data.buyerContact.toLowerCase());
  const orderIdNum = parsed.data.orderId && /^\d+$/.test(parsed.data.orderId) ? Number(parsed.data.orderId) : null;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const ticket = {
    id: nextId("ticket"),
    buyerUserId: buyer?.id ?? null,
    buyerName: parsed.data.buyerName,
    buyerContact: parsed.data.buyerContact,
    orderId: orderIdNum,
    subject: parsed.data.subject,
    status: "new",
    messages: [{ sender: "buyer", text: parsed.data.message, attachmentName, createdAt: now }],
    createdAt: now,
    updatedAt: now
  };
  db.supportTickets.unshift(ticket);
  addNotification("admin", "support_ticket", `\u041D\u043E\u0432\u043E\u0435 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0435 #${ticket.id}`, `${ticket.buyerName}: ${ticket.subject}`);
  saveDb();
  res.status(201).json({ ticket });
});
app.get("/api/support/tickets", (req, res) => {
  const contact = String(req.query.contact || "").trim().toLowerCase();
  const db = getDb();
  if (!contact) {
    res.json({ tickets: [] });
    return;
  }
  const tickets = db.supportTickets.filter((t) => t.buyerContact.toLowerCase() === contact);
  res.json({ tickets });
});
app.get("/api/admin/auth/status", (_req, res) => {
  const db = getDb();
  const envConfigured = isEnvAdminConfigured();
  const claimed = Boolean(db.adminAuth.passwordHash);
  res.json({
    setupRequired: !envConfigured && !claimed,
    totpEnabled: db.adminAuth.totpEnabled && Boolean(db.adminAuth.totpSecret),
    loginHint: db.adminAuth.login,
    telegramIdRequired: Boolean(process.env.ADMIN_TELEGRAM_ID || db.adminAuth.telegramId)
  });
});
app.post("/api/admin/auth/claim", (req, res) => {
  const ip = getClientIp(req);
  const db = getDb();
  if (isEnvAdminConfigured() || db.adminAuth.passwordHash) {
    res.status(409).json({ error: "\u0423\u0447\u0451\u0442\u043D\u0430\u044F \u0437\u0430\u043F\u0438\u0441\u044C \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430 \u0443\u0436\u0435 \u0430\u043A\u0442\u0438\u0432\u0438\u0440\u043E\u0432\u0430\u043D\u0430." });
    return;
  }
  const schema = z.object({
    login: z.string().trim().min(3).max(40),
    password: z.string().min(8).max(128),
    telegramId: z.string().trim().regex(/^\d{5,20}$/, "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0447\u0438\u0441\u043B\u043E\u0432\u043E\u0439 Telegram ID \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430.")
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u0430\u043A\u0442\u0438\u0432\u0430\u0446\u0438\u0438." });
    return;
  }
  db.adminAuth.login = parsed.data.login;
  db.adminAuth.passwordHash = hashPassword(parsed.data.password);
  db.adminAuth.telegramId = parsed.data.telegramId;
  db.adminAuth.claimedAt = (/* @__PURE__ */ new Date()).toISOString();
  db.settings.ownerTelegramId = parsed.data.telegramId;
  if (db.staff[0]) {
    db.staff[0].login = parsed.data.login;
    db.staff[0].telegramId = parsed.data.telegramId;
    db.staff[0].lastLoginAt = (/* @__PURE__ */ new Date()).toISOString();
  }
  const token = generateToken(32);
  adminSessions.set(token, {
    token,
    login: parsed.data.login,
    role: "owner",
    telegramId: parsed.data.telegramId,
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS
  });
  writeAuditLog(parsed.data.login, "owner", "owner_claimed", "admin_auth", "\u041F\u0435\u0440\u0432\u0438\u0447\u043D\u0430\u044F \u0430\u043A\u0442\u0438\u0432\u0430\u0446\u0438\u044F \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430", ip);
  saveDb();
  res.json({ token, login: parsed.data.login, role: "owner", telegramId: parsed.data.telegramId });
});
app.post("/api/admin/auth/login", (req, res) => {
  const ip = getClientIp(req);
  const limit = checkRateLimit(`admin-login:${ip}`, 8, 5 * 60 * 1e3);
  if (!limit.allowed) {
    res.status(429).json({ error: `\u0421\u043B\u0438\u0448\u043A\u043E\u043C \u043C\u043D\u043E\u0433\u043E \u043F\u043E\u043F\u044B\u0442\u043E\u043A \u0432\u0445\u043E\u0434\u0430. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 ${limit.retryAfterSec} \u0441\u0435\u043A.` });
    return;
  }
  const db = getDb();
  const login = String(req.body?.login || "").trim();
  const password = String(req.body?.password || "");
  const telegramId = String(req.body?.telegramId || "").trim();
  const totpCode = String(req.body?.totpCode || "").trim();
  const envPassword = process.env.ADMIN_PASSWORD || "";
  const expectedTgId = process.env.ADMIN_TELEGRAM_ID || db.adminAuth.telegramId;
  let passwordOk = false;
  if (envPassword) {
    passwordOk = safeEqual(password, envPassword);
  } else if (db.adminAuth.passwordHash) {
    passwordOk = verifyPassword(password, db.adminAuth.passwordHash);
  }
  if (!passwordOk || !safeEqual(login, db.adminAuth.login)) {
    writeAuditLog(login || "unknown", "guest", "login_failed", "admin_auth", "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043B\u043E\u0433\u0438\u043D \u0438\u043B\u0438 \u043F\u0430\u0440\u043E\u043B\u044C", ip);
    res.status(403).json({ error: "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0435 \u0443\u0447\u0451\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435." });
    return;
  }
  if (expectedTgId && !safeEqual(telegramId, expectedTgId)) {
    writeAuditLog(login, "guest", "login_failed", "admin_auth", "\u041D\u0435\u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0438\u0435 Telegram ID \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430", ip);
    res.status(403).json({ error: "\u0414\u043E\u0441\u0442\u0443\u043F \u0440\u0430\u0437\u0440\u0435\u0448\u0451\u043D \u0442\u043E\u043B\u044C\u043A\u043E \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0443 (\u043D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 Telegram ID)." });
    return;
  }
  if (db.adminAuth.totpEnabled && db.adminAuth.totpSecret) {
    const ok = verifyTotp(db.adminAuth.totpSecret, totpCode);
    if (!ok) {
      writeAuditLog(login, "guest", "login_2fa_failed", "admin_auth", "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043A\u043E\u0434 2FA", ip);
      res.status(403).json({ error: "\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u043A\u043E\u0434 \u0434\u0432\u0443\u0445\u0444\u0430\u043A\u0442\u043E\u0440\u043D\u043E\u0439 \u0430\u0443\u0442\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0446\u0438\u0438 (2FA)." });
      return;
    }
  }
  const token = generateToken(32);
  adminSessions.set(token, {
    token,
    login: db.adminAuth.login,
    role: "owner",
    telegramId: expectedTgId,
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS
  });
  if (db.staff[0]) db.staff[0].lastLoginAt = (/* @__PURE__ */ new Date()).toISOString();
  writeAuditLog(db.adminAuth.login, "owner", "login_success", "admin_auth", "\u0412\u0445\u043E\u0434 \u0432 \u043F\u0430\u043D\u0435\u043B\u044C \u0443\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u044F", ip);
  saveDb();
  res.json({
    token,
    login: db.adminAuth.login,
    role: "owner",
    telegramId: expectedTgId,
    totpEnabled: db.adminAuth.totpEnabled
  });
});
app.post("/api/admin/auth/logout", requireAdmin, (req, res) => {
  const token = getBearerToken(req);
  const s = getAdminSession(req);
  adminSessions.delete(token);
  writeAuditLog(s.login, s.role, "logout", "admin_auth", "\u0412\u044B\u0445\u043E\u0434 \u0438\u0437 \u043F\u0430\u043D\u0435\u043B\u0438 \u0443\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u044F", getClientIp(req));
  res.json({ ok: true });
});
app.post("/api/admin/security/totp/setup", requireAdmin, (req, res) => {
  const db = getDb();
  const secret = generateTotpSecret(20);
  db.adminAuth.totpSecret = secret;
  db.adminAuth.totpEnabled = false;
  saveDb();
  res.json({
    secret,
    otpauthUri: buildOtpAuthUri(secret, db.adminAuth.login, "ARTIKSHOP")
  });
});
app.post("/api/admin/security/totp/enable", requireAdmin, (req, res) => {
  const db = getDb();
  const code = String(req.body?.code || "");
  if (!db.adminAuth.totpSecret || !verifyTotp(db.adminAuth.totpSecret, code)) {
    res.status(400).json({ error: "\u041A\u043E\u0434 2FA \u043D\u0435 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D." });
    return;
  }
  db.adminAuth.totpEnabled = true;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "totp_enabled", "security", "\u0412\u043A\u043B\u044E\u0447\u0435\u043D\u0430 \u0434\u0432\u0443\u0445\u0444\u0430\u043A\u0442\u043E\u0440\u043D\u0430\u044F \u0430\u0443\u0442\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0446\u0438\u044F (2FA)", getClientIp(req));
  saveDb();
  res.json({ totpEnabled: true });
});
app.post("/api/admin/security/totp/disable", requireAdmin, (req, res) => {
  const db = getDb();
  db.adminAuth.totpEnabled = false;
  db.adminAuth.totpSecret = null;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "totp_disabled", "security", "\u041E\u0442\u043A\u043B\u044E\u0447\u0435\u043D\u0430 \u0434\u0432\u0443\u0445\u0444\u0430\u043A\u0442\u043E\u0440\u043D\u0430\u044F \u0430\u0443\u0442\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0446\u0438\u044F (2FA)", getClientIp(req));
  saveDb();
  res.json({ totpEnabled: false });
});
app.post("/api/admin/security/password", requireAdmin, (req, res) => {
  const schema = z.object({ currentPassword: z.string(), newPassword: z.string().min(8).max(128) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "\u041D\u043E\u0432\u044B\u0439 \u043F\u0430\u0440\u043E\u043B\u044C \u0434\u043E\u043B\u0436\u0435\u043D \u0441\u043E\u0434\u0435\u0440\u0436\u0430\u0442\u044C \u043C\u0438\u043D\u0438\u043C\u0443\u043C 8 \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432." });
    return;
  }
  const db = getDb();
  if (db.adminAuth.passwordHash && !verifyPassword(parsed.data.currentPassword, db.adminAuth.passwordHash)) {
    res.status(403).json({ error: "\u0422\u0435\u043A\u0443\u0449\u0438\u0439 \u043F\u0430\u0440\u043E\u043B\u044C \u043D\u0435\u0432\u0435\u0440\u0435\u043D." });
    return;
  }
  db.adminAuth.passwordHash = hashPassword(parsed.data.newPassword);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "password_changed", "security", "\u0421\u043C\u0435\u043D\u0430 \u043F\u0430\u0440\u043E\u043B\u044F \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430", getClientIp(req));
  saveDb();
  res.json({ ok: true });
});
app.get("/api/admin/overview", requireAdmin, (_req, res) => {
  const db = getDb();
  const paidStatuses = /* @__PURE__ */ new Set(["paid", "processing", "waiting", "in_progress", "ready", "delivered", "confirmed"]);
  const paidOrdersList = db.orders.filter((o) => paidStatuses.has(o.status));
  const todayStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  const monthStr = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
  const year = (/* @__PURE__ */ new Date()).getFullYear();
  const totalRevenueRub = paidOrdersList.reduce((acc, o) => acc + o.totalRub, 0);
  const todayRevenueRub = paidOrdersList.filter((o) => o.createdAt.startsWith(todayStr)).reduce((acc, o) => acc + o.totalRub, 0);
  const monthRevenueRub = paidOrdersList.filter((o) => o.createdAt.startsWith(monthStr)).reduce((acc, o) => acc + o.totalRub, 0);
  const totalRefundsRub = db.refunds.filter((r) => r.status === "completed").reduce((acc, r) => acc + r.amountRub, 0);
  const npdUsedYearRub = db.receipts.filter((r) => r.status === "issued" && new Date(r.createdAt).getFullYear() === year).reduce((acc, r) => acc + r.amountRub, 0);
  const revenueSeries = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    const key = d.toISOString().slice(0, 10);
    const label = `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}`;
    const dayPaid = paidOrdersList.filter((o) => o.createdAt.startsWith(key));
    revenueSeries.push({
      date: label,
      revenue: dayPaid.reduce((acc, o) => acc + o.totalRub, 0),
      orders: db.orders.filter((o) => o.createdAt.startsWith(key)).length
    });
  }
  const metrics = {
    totalRevenueRub,
    todayRevenueRub,
    monthRevenueRub,
    totalOrders: db.orders.length,
    pendingOrders: db.orders.filter((o) => o.status === "pending").length,
    paidOrders: paidOrdersList.length,
    processingOrders: db.orders.filter((o) => ["processing", "waiting", "in_progress", "ready"].includes(o.status)).length,
    totalBuyers: db.users.length,
    activeProducts: db.products.filter((p) => p.status === "published").length,
    openServiceTasks: db.serviceTasks.filter((t) => !["done", "cancelled", "refunded"].includes(t.status)).length,
    npdUsedYearRub,
    npdAnnualLimitRub: db.settings.npdAnnualLimitRub,
    totalRefundsRub,
    averageOrderRub: paidOrdersList.length ? Math.round(totalRevenueRub / paidOrdersList.length) : 0,
    revenueSeries
  };
  res.json({
    metrics,
    categories: db.categories,
    products: db.products,
    services: db.services,
    orders: db.orders,
    users: db.users,
    payments: db.payments,
    paymentLogs: db.paymentLogs,
    refunds: db.refunds,
    receipts: db.receipts,
    serviceTasks: db.serviceTasks,
    promocodes: db.promocodes,
    reviews: db.reviews,
    supportTickets: db.supportTickets,
    notifications: db.notifications.filter((n) => n.audience === "admin"),
    files: db.files,
    staff: db.staff,
    auditLogs: db.auditLogs,
    broadcasts: db.broadcasts,
    designSettings: db.designSettings,
    settings: getPublicSettings(),
    totpEnabled: db.adminAuth.totpEnabled
  });
});
app.post("/api/admin/upload", requireAdmin, upload.single("file"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "\u0424\u0430\u0439\u043B \u043D\u0435 \u043F\u0435\u0440\u0435\u0434\u0430\u043D." });
    return;
  }
  const visibility = req.body?.visibility === "public_image" ? "public_image" : "private_digital";
  const ext = path3.extname(req.file.originalname || "").toLowerCase();
  if (visibility === "public_image" && !ALLOWED_IMAGE_EXT.has(ext)) {
    fs3.unlinkSync(req.file.path);
    res.status(400).json({ error: "\u0414\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B \u0442\u043E\u043B\u044C\u043A\u043E \u0438\u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u0438\u044F JPG, PNG, WebP \u0438\u043B\u0438 GIF." });
    return;
  }
  const db = getDb();
  const id = crypto2.randomUUID();
  const stored = {
    id,
    originalName: path3.basename(req.file.originalname || "file"),
    storedName: req.file.filename,
    mimeType: req.file.mimetype || "application/octet-stream",
    sizeBytes: req.file.size,
    visibility,
    linkedProductId: req.body?.productId ? Number(req.body.productId) : null,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.files.unshift(stored);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "file_uploaded", `file:${id}`, `\u0417\u0430\u0433\u0440\u0443\u0436\u0435\u043D \u0444\u0430\u0439\u043B ${stored.originalName}`, getClientIp(req));
  saveDb();
  res.status(201).json({
    file: stored,
    publicUrl: visibility === "public_image" ? `/api/uploads/${id}` : null
  });
});
app.delete("/api/admin/files/:id", requireAdmin, (req, res) => {
  const db = getDb();
  const idx = db.files.findIndex((f) => f.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "\u0424\u0430\u0439\u043B \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  const [removed] = db.files.splice(idx, 1);
  const resolved = path3.resolve(UPLOADS_DIR, path3.basename(removed.storedName));
  if (resolved.startsWith(UPLOADS_DIR + path3.sep) && fs3.existsSync(resolved)) {
    fs3.unlinkSync(resolved);
  }
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "file_deleted", `file:${removed.id}`, `\u0423\u0434\u0430\u043B\u0451\u043D \u0444\u0430\u0439\u043B ${removed.originalName}`, getClientIp(req));
  saveDb();
  res.json({ ok: true });
});
var productSchema = z.object({
  categoryId: z.number().int().positive(),
  title: z.string().trim().min(2).max(140),
  shortDescription: z.string().trim().max(260).default(""),
  fullDescription: z.string().trim().max(5e3).default(""),
  priceRub: z.number().min(0),
  priceStars: z.number().int().min(0).default(0),
  imageUrl: z.string().nullable().default(null),
  gallery: z.array(z.string()).default([]),
  digitalFileId: z.string().nullable().default(null),
  digitalFileName: z.string().nullable().default(null),
  whatsIncluded: z.string().max(1500).default(""),
  deliveryTerm: z.string().max(180).default("\u041C\u0433\u043D\u043E\u0432\u0435\u043D\u043D\u0430\u044F \u0430\u0432\u0442\u043E\u0432\u044B\u0434\u0430\u0447\u0430"),
  terms: z.string().max(1500).default(""),
  stock: z.number().int().min(0).nullable().default(null),
  status: z.enum(["draft", "published", "hidden"]).default("draft"),
  isVerified: z.boolean().default(false)
});
app.post("/api/admin/products", requireAdmin, (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043F\u043E\u043B\u044F \u0442\u043E\u0432\u0430\u0440\u0430." });
    return;
  }
  const d = parsed.data;
  if (d.status === "published" && (d.priceRub <= 0 || !d.fullDescription.trim())) {
    res.status(400).json({ error: "\u041D\u0435\u043B\u044C\u0437\u044F \u043E\u043F\u0443\u0431\u043B\u0438\u043A\u043E\u0432\u0430\u0442\u044C \u0442\u043E\u0432\u0430\u0440 \u0431\u0435\u0437 \u0446\u0435\u043D\u044B (>0 \u20BD) \u0438 \u043F\u043E\u043B\u043D\u043E\u0433\u043E \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u044F." });
    return;
  }
  const db = getDb();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const product = {
    id: nextId("product"),
    ...d,
    imageUrl: d.imageUrl ? sanitizeHttpUrl(d.imageUrl) || null : null,
    createdAt: now,
    updatedAt: now
  };
  db.products.unshift(product);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "product_created", `product:${product.id}`, `\u0421\u043E\u0437\u0434\u0430\u043D \u0442\u043E\u0432\u0430\u0440 \xAB${product.title}\xBB (${product.priceRub} \u20BD)`, getClientIp(req));
  saveDb();
  res.status(201).json({ product });
});
app.put("/api/admin/products/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043F\u043E\u043B\u044F \u0442\u043E\u0432\u0430\u0440\u0430." });
    return;
  }
  const d = parsed.data;
  if (d.status === "published" && (d.priceRub <= 0 || !d.fullDescription.trim())) {
    res.status(400).json({ error: "\u041D\u0435\u043B\u044C\u0437\u044F \u043E\u043F\u0443\u0431\u043B\u0438\u043A\u043E\u0432\u0430\u0442\u044C \u0442\u043E\u0432\u0430\u0440 \u0431\u0435\u0437 \u0446\u0435\u043D\u044B (>0 \u20BD) \u0438 \u043F\u043E\u043B\u043D\u043E\u0433\u043E \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u044F." });
    return;
  }
  const db = getDb();
  const idx = db.products.findIndex((p) => p.id === id);
  if (idx === -1) {
    res.status(404).json({ error: "\u0422\u043E\u0432\u0430\u0440 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  db.products[idx] = {
    ...db.products[idx],
    ...d,
    imageUrl: d.imageUrl ? sanitizeHttpUrl(d.imageUrl) || null : null,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "product_updated", `product:${id}`, `\u041E\u0431\u043D\u043E\u0432\u043B\u0451\u043D \u0442\u043E\u0432\u0430\u0440 \xAB${d.title}\xBB`, getClientIp(req));
  saveDb();
  res.json({ product: db.products[idx] });
});
app.delete("/api/admin/products/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const idx = db.products.findIndex((p) => p.id === id);
  if (idx === -1) {
    res.status(404).json({ error: "\u0422\u043E\u0432\u0430\u0440 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  const [removed] = db.products.splice(idx, 1);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "product_deleted", `product:${id}`, `\u0423\u0434\u0430\u043B\u0451\u043D \u0442\u043E\u0432\u0430\u0440 \xAB${removed.title}\xBB`, getClientIp(req));
  saveDb();
  res.json({ ok: true });
});
app.post("/api/admin/categories", requireAdmin, (req, res) => {
  const name = String(req.body?.name || "").trim();
  const slug = String(req.body?.slug || name.toLowerCase().replace(/[^a-zа-я0-9]+/gi, "-")).replace(/^-|-$/g, "");
  if (!name) {
    res.status(400).json({ error: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u0438." });
    return;
  }
  const db = getDb();
  const cat = {
    id: nextId("category"),
    slug,
    name,
    description: String(req.body?.description || "").trim(),
    sortOrder: Number(req.body?.sortOrder || db.categories.length + 1),
    isActive: req.body?.isActive !== false
  };
  db.categories.push(cat);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "category_created", `category:${cat.id}`, `\u0414\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u0430 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044F \xAB${cat.name}\xBB`, getClientIp(req));
  saveDb();
  res.status(201).json({ category: cat });
});
app.put("/api/admin/categories/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const cat = db.categories.find((c) => c.id === id);
  if (!cat) {
    res.status(404).json({ error: "\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044F \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430." });
    return;
  }
  if (typeof req.body?.name === "string") cat.name = req.body.name.trim();
  if (typeof req.body?.description === "string") cat.description = req.body.description.trim();
  if (typeof req.body?.sortOrder === "number") cat.sortOrder = req.body.sortOrder;
  if (typeof req.body?.isActive === "boolean") cat.isActive = req.body.isActive;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "category_updated", `category:${id}`, `\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0430 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044F \xAB${cat.name}\xBB`, getClientIp(req));
  saveDb();
  res.json({ category: cat });
});
app.delete("/api/admin/categories/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const idx = db.categories.findIndex((c) => c.id === id);
  if (idx === -1) {
    res.status(404).json({ error: "\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044F \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430." });
    return;
  }
  const [removed] = db.categories.splice(idx, 1);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "category_deleted", `category:${id}`, `\u0423\u0434\u0430\u043B\u0435\u043D\u0430 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044F \xAB${removed.name}\xBB`, getClientIp(req));
  saveDb();
  res.json({ ok: true });
});
var serviceSchema = z.object({
  categoryId: z.number().int().positive(),
  title: z.string().trim().min(2).max(140),
  shortDescription: z.string().trim().max(260).default(""),
  fullDescription: z.string().trim().max(5e3).default(""),
  priceRub: z.number().min(0),
  priceStars: z.number().int().min(0).default(0),
  deliveryTerm: z.string().max(180).default(""),
  examplesText: z.string().max(1500).default(""),
  imageUrl: z.string().nullable().default(null),
  acceptingOrders: z.boolean().default(true),
  status: z.enum(["draft", "published", "hidden"]).default("draft")
});
app.post("/api/admin/services", requireAdmin, (req, res) => {
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043F\u043E\u043B\u044F \u0443\u0441\u043B\u0443\u0433\u0438." });
    return;
  }
  if (parsed.data.status === "published" && (parsed.data.priceRub <= 0 || !parsed.data.fullDescription.trim())) {
    res.status(400).json({ error: "\u0414\u043B\u044F \u043F\u0443\u0431\u043B\u0438\u043A\u0430\u0446\u0438\u0438 \u0443\u0441\u043B\u0443\u0433\u0438 \u0442\u0440\u0435\u0431\u0443\u044E\u0442\u0441\u044F \u0446\u0435\u043D\u0430 \u0438 \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u0435." });
    return;
  }
  const db = getDb();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const service = {
    id: nextId("service"),
    ...parsed.data,
    imageUrl: parsed.data.imageUrl ? sanitizeHttpUrl(parsed.data.imageUrl) || null : null,
    createdAt: now,
    updatedAt: now
  };
  db.services.unshift(service);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "service_created", `service:${service.id}`, `\u0421\u043E\u0437\u0434\u0430\u043D\u0430 \u0443\u0441\u043B\u0443\u0433\u0430 \xAB${service.title}\xBB`, getClientIp(req));
  saveDb();
  res.status(201).json({ service });
});
app.put("/api/admin/services/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043F\u043E\u043B\u044F \u0443\u0441\u043B\u0443\u0433\u0438." });
    return;
  }
  const db = getDb();
  const idx = db.services.findIndex((sv) => sv.id === id);
  if (idx === -1) {
    res.status(404).json({ error: "\u0423\u0441\u043B\u0443\u0433\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430." });
    return;
  }
  db.services[idx] = { ...db.services[idx], ...parsed.data, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "service_updated", `service:${id}`, `\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0430 \u0443\u0441\u043B\u0443\u0433\u0430 \xAB${parsed.data.title}\xBB`, getClientIp(req));
  saveDb();
  res.json({ service: db.services[idx] });
});
app.delete("/api/admin/services/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const idx = db.services.findIndex((sv) => sv.id === id);
  if (idx === -1) {
    res.status(404).json({ error: "\u0423\u0441\u043B\u0443\u0433\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430." });
    return;
  }
  const [removed] = db.services.splice(idx, 1);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "service_deleted", `service:${id}`, `\u0423\u0434\u0430\u043B\u0435\u043D\u0430 \u0443\u0441\u043B\u0443\u0433\u0430 \xAB${removed.title}\xBB`, getClientIp(req));
  saveDb();
  res.json({ ok: true });
});
app.put("/api/admin/service-tasks/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const task = db.serviceTasks.find((t) => t.id === id);
  if (!task) {
    res.status(404).json({ error: "\u0417\u0430\u0434\u0430\u0447\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430." });
    return;
  }
  if (req.body?.status) task.status = req.body.status;
  if (req.body?.comment && String(req.body.comment).trim()) {
    task.comments.push({ author: "admin", text: String(req.body.comment).trim(), createdAt: (/* @__PURE__ */ new Date()).toISOString() });
  }
  task.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "service_task_updated", `task:${id}`, `\u0421\u0442\u0430\u0442\u0443\u0441 \u0437\u0430\u0434\u0430\u0447\u0438 \u0443\u0441\u043B\u0443\u0433\u0438 #${id}: ${task.status}`, getClientIp(req));
  saveDb();
  res.json({ task });
});
app.put("/api/admin/orders/:id/status", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const newStatus = String(req.body?.status || "");
  const db = getDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    res.status(404).json({ error: "\u0417\u0430\u043A\u0430\u0437 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  if (newStatus === "paid") {
    const hasVerifiedPayment = db.payments.some((p) => p.orderId === id && p.status === "success" && p.verifiedSignature);
    if (!hasVerifiedPayment) {
      res.status(403).json({ error: "\u0417\u0430\u043F\u0440\u0435\u0449\u0435\u043D\u043E \u0432\u0440\u0443\u0447\u043D\u0443\u044E \u043F\u0435\u0440\u0435\u0432\u043E\u0434\u0438\u0442\u044C \u0437\u0430\u043A\u0430\u0437 \u0432 \xAB\u041E\u043F\u043B\u0430\u0447\u0435\u043D\xBB \u0431\u0435\u0437 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D\u043D\u043E\u0433\u043E \u0443\u0432\u0435\u0434\u043E\u043C\u043B\u0435\u043D\u0438\u044F \u043F\u043B\u0430\u0442\u0451\u0436\u043D\u043E\u0439 \u0441\u0438\u0441\u0442\u0435\u043C\u044B." });
      return;
    }
  }
  order.status = newStatus;
  order.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "order_status_changed", `order:${id}`, `\u0421\u0442\u0430\u0442\u0443\u0441 \u0437\u0430\u043A\u0430\u0437\u0430 #${id} \u0438\u0437\u043C\u0435\u043D\u0451\u043D \u043D\u0430 \xAB${newStatus}\xBB`, getClientIp(req));
  saveDb();
  res.json({ order });
});
app.put("/api/admin/users/:id/ban", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const user = db.users.find((u) => u.id === id);
  if (!user) {
    res.status(404).json({ error: "\u041F\u043E\u043A\u0443\u043F\u0430\u0442\u0435\u043B\u044C \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  user.isBanned = Boolean(req.body?.isBanned);
  user.banReason = user.isBanned ? String(req.body?.reason || "\u041D\u0430\u0440\u0443\u0448\u0435\u043D\u0438\u0435 \u043F\u0440\u0430\u0432\u0438\u043B").trim() : null;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, user.isBanned ? "user_banned" : "user_unbanned", `user:${id}`, `${user.name}: ${user.banReason || "\u0440\u0430\u0437\u0431\u043B\u043E\u043A\u0438\u0440\u043E\u0432\u0430\u043D"}`, getClientIp(req));
  saveDb();
  res.json({ user });
});
app.post("/api/admin/promocodes", requireAdmin, (req, res) => {
  const schema = z.object({
    code: z.string().trim().min(2).max(40),
    discountType: z.enum(["percent", "fixed"]),
    value: z.number().positive(),
    maxUses: z.number().int().positive().nullable().default(null),
    expiresAt: z.string().nullable().default(null),
    isActive: z.boolean().default(true)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u044B \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434\u0430." });
    return;
  }
  const db = getDb();
  const code = parsed.data.code.toUpperCase();
  if (db.promocodes.some((p) => p.code.toUpperCase() === code)) {
    res.status(409).json({ error: "\u0422\u0430\u043A\u043E\u0439 \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u0443\u0436\u0435 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u0435\u0442." });
    return;
  }
  const promo = {
    id: nextId("promocode"),
    code,
    discountType: parsed.data.discountType,
    value: parsed.data.value,
    maxUses: parsed.data.maxUses,
    usedCount: 0,
    expiresAt: parsed.data.expiresAt,
    productIds: [],
    isActive: parsed.data.isActive,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.promocodes.unshift(promo);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "promo_created", `promo:${promo.id}`, `\u0421\u043E\u0437\u0434\u0430\u043D \u043F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 ${promo.code}`, getClientIp(req));
  saveDb();
  res.status(201).json({ promocode: promo });
});
app.put("/api/admin/promocodes/:id/toggle", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const p = db.promocodes.find((x) => x.id === id);
  if (!p) {
    res.status(404).json({ error: "\u041F\u0440\u043E\u043C\u043E\u043A\u043E\u0434 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  p.isActive = !p.isActive;
  saveDb();
  res.json({ promocode: p });
});
app.put("/api/admin/refunds/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const refund = db.refunds.find((r) => r.id === id);
  if (!refund) {
    res.status(404).json({ error: "\u0417\u0430\u044F\u0432\u043A\u0430 \u043D\u0430 \u0432\u043E\u0437\u0432\u0440\u0430\u0442 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430." });
    return;
  }
  const status = req.body?.status;
  if (["approved", "rejected", "completed"].includes(status)) refund.status = status;
  if (typeof req.body?.resolutionComment === "string") refund.resolutionComment = req.body.resolutionComment.trim();
  refund.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  if (refund.status === "completed") {
    const order = db.orders.find((o) => o.id === refund.orderId);
    if (order) order.status = "refunded";
  }
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "refund_updated", `refund:${id}`, `\u0412\u043E\u0437\u0432\u0440\u0430\u0442 #${id} \u2192 ${refund.status}`, getClientIp(req));
  saveDb();
  res.json({ refund });
});
app.put("/api/admin/receipts/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const receipt = db.receipts.find((r) => r.id === id);
  if (!receipt) {
    res.status(404).json({ error: "\u0427\u0435\u043A \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  if (["issued", "error", "cancelled", "pending"].includes(req.body?.status)) receipt.status = req.body.status;
  if (typeof req.body?.receiptNumber === "string") receipt.receiptNumber = req.body.receiptNumber.trim() || null;
  if (typeof req.body?.errorText === "string") receipt.errorText = req.body.errorText.trim() || null;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "receipt_updated", `receipt:${id}`, `\u0427\u0435\u043A #${id} \u2192 ${receipt.status}`, getClientIp(req));
  saveDb();
  res.json({ receipt });
});
app.post("/api/admin/tickets/:id/reply", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const ticket = db.supportTickets.find((t) => t.id === id);
  if (!ticket) {
    res.status(404).json({ error: "\u041E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0435 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u043E." });
    return;
  }
  const text = String(req.body?.text || "").trim();
  if (text) {
    ticket.messages.push({ sender: "admin", text, attachmentName: null, createdAt: (/* @__PURE__ */ new Date()).toISOString() });
  }
  if (req.body?.status) ticket.status = req.body.status;
  ticket.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "ticket_replied", `ticket:${id}`, `\u041E\u0442\u0432\u0435\u0442 \u043D\u0430 \u043E\u0431\u0440\u0430\u0449\u0435\u043D\u0438\u0435 #${id}`, getClientIp(req));
  saveDb();
  res.json({ ticket });
});
app.put("/api/admin/reviews/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const rev = db.reviews.find((r) => r.id === id);
  if (!rev) {
    res.status(404).json({ error: "\u041E\u0442\u0437\u044B\u0432 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D." });
    return;
  }
  if (typeof req.body?.adminReply === "string") rev.adminReply = req.body.adminReply.trim() || null;
  if (typeof req.body?.isHidden === "boolean") rev.isHidden = req.body.isHidden;
  saveDb();
  res.json({ review: rev });
});
app.post("/api/admin/broadcasts", requireAdmin, (req, res) => {
  const schema = z.object({
    title: z.string().trim().min(2).max(120),
    audience: z.enum(["all", "active", "buyers"]),
    messageText: z.string().trim().min(5).max(3e3),
    buttonText: z.string().trim().max(64).default(""),
    buttonUrl: z.string().trim().max(300).default("")
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "\u0417\u0430\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043E\u043A \u0438 \u0442\u0435\u043A\u0441\u0442 \u0440\u0430\u0441\u0441\u044B\u043B\u043A\u0438." });
    return;
  }
  const db = getDb();
  const targets = db.users.filter((u) => {
    if (u.isBanned) return false;
    if (parsed.data.audience === "buyers") return db.orders.some((o) => o.buyerUserId === u.id && ["paid", "delivered", "confirmed"].includes(o.status));
    return true;
  });
  const record = {
    id: nextId("broadcast"),
    ...parsed.data,
    buttonUrl: sanitizeHttpUrl(parsed.data.buttonUrl),
    totalTargets: targets.length,
    deliveredCount: 0,
    failedCount: 0,
    blockedCount: 0,
    status: "draft",
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.broadcasts.unshift(record);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "broadcast_created", `broadcast:${record.id}`, `\u041F\u043E\u0434\u0433\u043E\u0442\u043E\u0432\u043B\u0435\u043D\u0430 \u0440\u0430\u0441\u0441\u044B\u043B\u043A\u0430 \xAB${record.title}\xBB (\u043F\u043E\u043B\u0443\u0447\u0430\u0442\u0435\u043B\u0435\u0439: ${targets.length})`, getClientIp(req));
  saveDb();
  res.status(201).json({ broadcast: record });
});
app.post("/api/admin/staff", requireAdmin, (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80),
    login: z.string().trim().min(3).max(40),
    telegramId: z.string().trim().regex(/^\d{5,20}$/),
    role: z.enum(["admin", "order_manager", "service_specialist", "support_specialist"])
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0438\u043C\u044F, \u043B\u043E\u0433\u0438\u043D, Telegram ID \u0438 \u0440\u043E\u043B\u044C." });
    return;
  }
  const db = getDb();
  const member = {
    id: nextId("staff"),
    ...parsed.data,
    isActive: true,
    lastLoginAt: null,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.staff.push(member);
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "staff_added", `staff:${member.id}`, `\u0414\u043E\u0431\u0430\u0432\u043B\u0435\u043D \u0441\u043E\u0442\u0440\u0443\u0434\u043D\u0438\u043A ${member.name} (${member.role})`, getClientIp(req));
  saveDb();
  res.status(201).json({ member });
});
app.put("/api/admin/staff/:id/toggle", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const db = getDb();
  const member = db.staff.find((m) => m.id === id);
  if (!member || member.role === "owner") {
    res.status(400).json({ error: "\u041D\u0435\u0432\u043E\u0437\u043C\u043E\u0436\u043D\u043E \u0438\u0437\u043C\u0435\u043D\u0438\u0442\u044C \u0441\u0442\u0430\u0442\u0443\u0441 \u0432\u043B\u0430\u0434\u0435\u043B\u044C\u0446\u0430." });
    return;
  }
  member.isActive = !member.isActive;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "staff_toggled", `staff:${id}`, `${member.name}: ${member.isActive ? "\u0430\u043A\u0442\u0438\u0432\u0438\u0440\u043E\u0432\u0430\u043D" : "\u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D"}`, getClientIp(req));
  saveDb();
  res.json({ member });
});
app.put("/api/admin/design", requireAdmin, (req, res) => {
  const db = getDb();
  const body = req.body || {};
  if (typeof body.brandName === "string") db.designSettings.brandName = body.brandName.trim() || "ARTIKSHOP";
  if (typeof body.slogan === "string") db.designSettings.slogan = body.slogan.trim();
  if (typeof body.heroTitle === "string") db.designSettings.heroTitle = body.heroTitle.trim();
  if (typeof body.heroDescription === "string") db.designSettings.heroDescription = body.heroDescription.trim();
  if (typeof body.primaryCtaLabel === "string") db.designSettings.primaryCtaLabel = body.primaryCtaLabel.trim();
  if (typeof body.secondaryCtaLabel === "string") db.designSettings.secondaryCtaLabel = body.secondaryCtaLabel.trim();
  if (typeof body.crownGlowEnabled === "boolean") db.designSettings.crownGlowEnabled = body.crownGlowEnabled;
  if (typeof body.showShimmer === "boolean") db.designSettings.showShimmer = body.showShimmer;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "design_updated", "design_settings", "\u041E\u0431\u043D\u043E\u0432\u043B\u0451\u043D \u0434\u0438\u0437\u0430\u0439\u043D \u0433\u043B\u0430\u0432\u043D\u043E\u0439 \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B", getClientIp(req));
  saveDb();
  res.json({ designSettings: db.designSettings });
});
app.put("/api/admin/settings", requireAdmin, (req, res) => {
  const db = getDb();
  const b = req.body || {};
  const allowedStrings = ["siteUrl", "supportContact", "telegramChannelUrl", "sellerFullName", "sellerInn", "sellerEmail", "sellerTelegram"];
  for (const key of allowedStrings) {
    if (typeof b[key] === "string") {
      db.settings[key] = b[key].trim();
    }
  }
  if (typeof b.requireChannelSub === "boolean") db.settings.requireChannelSub = b.requireChannelSub;
  if (typeof b.notifySound === "boolean") db.settings.notifySound = b.notifySound;
  if (typeof b.notifyTelegram === "boolean") db.settings.notifyTelegram = b.notifyTelegram;
  if (typeof b.robokassaTestMode === "boolean") db.settings.robokassaTestMode = b.robokassaTestMode;
  if (typeof b.npdAnnualLimitRub === "number" && b.npdAnnualLimitRub > 0) db.settings.npdAnnualLimitRub = b.npdAnnualLimitRub;
  if (typeof b.autoConfirmDays === "number" && b.autoConfirmDays >= 1) db.settings.autoConfirmDays = b.autoConfirmDays;
  const s = getAdminSession(req);
  writeAuditLog(s.login, s.role, "settings_updated", "settings", "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u044B \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430 \u0438 \u0440\u0435\u043A\u0432\u0438\u0437\u0438\u0442\u044B \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0430", getClientIp(req));
  saveDb();
  res.json({ settings: getPublicSettings() });
});
app.put("/api/admin/notifications/read-all", requireAdmin, (_req, res) => {
  const db = getDb();
  for (const n of db.notifications) {
    if (n.audience === "admin") n.isRead = true;
  }
  saveDb();
  res.json({ ok: true });
});
app.get("/api/admin/export/orders.csv", requireAdmin, (_req, res) => {
  const db = getDb();
  const header = ["OrderID", "Date", "Buyer", "Email", "Method", "Status", "SubtotalRUB", "DiscountRUB", "TotalRUB", "TotalStars", "Promocode"].join(",");
  const rows = db.orders.map(
    (o) => [o.id, o.createdAt, o.buyerName, o.buyerEmail, o.paymentMethod, o.status, o.subtotalRub, o.discountRub, o.totalRub, o.totalStars, o.promocode || ""].map(csvEscape).join(",")
  );
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="artikshop-orders.csv"');
  res.send("\uFEFF" + [header, ...rows].join("\n"));
});
app.get("/api/admin/export/backup.json", requireAdmin, (_req, res) => {
  const db = getDb();
  const { adminAuth: _secret, ...safeSnapshot } = db;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="artikshop-backup.json"');
  res.send(JSON.stringify(safeSnapshot, null, 2));
});
app.post("/api/admin/payments/verify-md5", requireAdmin, (req, res) => {
  const outSum = String(req.body?.outSum || "").trim();
  const invId = String(req.body?.invId || "").trim();
  const signature = String(req.body?.signature || "").trim();
  const pass2 = process.env.ROBOKASSA_PASS2 || "";
  if (!pass2) {
    res.json({ configured: false, valid: false, message: "ROBOKASSA_PASS2 \u043D\u0435 \u0437\u0430\u0434\u0430\u043D \u0432 \u0441\u0435\u0440\u0432\u0435\u0440\u043D\u044B\u0445 \u043F\u0435\u0440\u0435\u043C\u0435\u043D\u043D\u044B\u0445 \u043E\u043A\u0440\u0443\u0436\u0435\u043D\u0438\u044F." });
    return;
  }
  const valid = verifyRobokassaResult(outSum, invId, pass2, signature);
  res.json({ configured: true, valid, message: valid ? "\u041F\u043E\u0434\u043F\u0438\u0441\u044C MD5 \u043A\u043E\u0440\u0440\u0435\u043A\u0442\u043D\u0430." : "\u041F\u043E\u0434\u043F\u0438\u0441\u044C MD5 \u043D\u0435 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442." });
});
app.get("/api/admin/vps-bundle", requireAdmin, (_req, res) => {
  res.json({ files: getVpsBlueprintFiles() });
});
app.get("/api/admin/vps-bundle/download", requireAdmin, async (_req, res) => {
  const zip = new JSZip();
  for (const f of getVpsBlueprintFiles()) {
    zip.file(f.path, f.content);
  }
  const buffer = await zip.generateAsync({ type: "nodebuffer" });
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", 'attachment; filename="artikshop-vps.zip"');
  res.send(buffer);
});
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path3.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path3.resolve(distDir, "index.html"));
    });
  }
  const PORT = Number(process.env.PORT || 3e3);
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ARTIKSHOP server listening on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start ARTIKSHOP server:", err);
  process.exit(1);
});
