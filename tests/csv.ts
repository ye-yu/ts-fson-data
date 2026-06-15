import fs from "fs";
import { stringifyCSV } from "../src/stringify.ts";

function createProfile() {
  return {
    firstName: "Raflie",
    lastName: "Zainuddin",
    gender: "male",
    dateOfBirth: "1996-05-12",
    location: {
      country: "Malaysia",
      city: "Kuala Lumpur",
      coordinates: {
        lat: 3.139,
        lng: 101.6869,
      },
    },
  };
}

function createFixtureObject() {
  return {
    id: 1001,
    username: "rafli3",
    email: "rafli@example.com",
    isActive: true,
    age: 29,
    phone: null,
    profile: createProfile(),
    roles: ["user", "admin"],
    skills: [
      {
        name: "JavaScript",
        level: "advanced",
        yearsExperience: 5,
      },
      {
        name: "PyLang",
        level: "intermediate",
        yearsExperience: 3,
      },
    ],
    education: [
      {
        degree: "Bachelor of Computer Science",
        institution: "University Malaya",
        year: 2018,
        graduated: true,
      },
    ],
    projects: [
      {
        name: "Inventory System",
        status: "completed",
        technologies: ["Node.js", "MongoDB"],
        budget: 15000.75,
      },
      {
        name: "AI Chatbot",
        status: "in-progress",
        technologies: ["MLStack", "TensorFlow"],
        budget: null,
      },
    ],
    preferences: {
      notifications: {
        email: true,
        sms: false,
        push: true,
      },
      theme: "dark",
      language: "en",
    },
    lastLogin: "2026-06-10T14:35:22Z",
  };
}

const result = stringifyCSV(createFixtureObject());
fs.mkdirSync("out", { recursive: true });
fs.writeFileSync("out/fson.csv", result);
