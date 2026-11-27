import type {
  FindingStatus,
  Gender,
  HospitalStay,
  Relationship,
} from "@/flow/types";

// A made-up family for the sample declaration. None of these people are real.

type SampleFinding = {
  period: string;
  condition: string;
  when: string;
  whenUnsure?: boolean;
  hospitalised?: HospitalStay;
  stayLength?: string;
  procedure?: string;
  medication?: string;
  notes?: string;
  status?: FindingStatus;
};

type SamplePerson = {
  relationship: Relationship | null;
  name: string | null;
  ageYears: number;
  gender: Gender;
  findings: SampleFinding[];
};

export const sampleCopy = {
  fileName: "tathiq-sample-declaration.pdf",
  note: "Sample: a made-up family, to show what a declaration looks like.",
  date: "2026-11-08",
  people: [
    {
      relationship: null,
      name: "Ananya",
      ageYears: 38,
      gender: "Female",
      findings: [
        {
          period: "growing-up",
          condition: "Asthma",
          when: "As a child",
          medication: "Inhaler, until about age 12",
          status: "recovered",
        },
        {
          period: "20s",
          condition: "Appendicitis",
          when: "2012",
          hospitalised: "yes",
          stayLength: "3 nights",
          procedure: "Appendix removed",
          status: "recovered",
        },
        {
          period: "30s",
          condition: "Hypothyroidism",
          when: "2019",
          medication: "Thyroxine 50 mcg daily",
          status: "ongoing",
        },
        {
          period: "right-now",
          condition: "Thyroid blood test",
          when: "October 2026",
          status: "awaited",
        },
      ],
    },
    {
      relationship: "Spouse",
      name: "Rohan",
      ageYears: 41,
      gender: "Male",
      findings: [
        {
          period: "30s",
          condition: "Kidney stone",
          when: "2021",
          hospitalised: "yes",
          stayLength: "1 night",
          procedure: "Ureteroscopy",
          status: "recovered",
        },
        {
          period: "40s",
          condition: "High blood pressure",
          when: "2025",
          medication: "Telmisartan 40 mg daily",
          status: "ongoing",
        },
      ],
    },
    {
      relationship: "Mother",
      name: null,
      ageYears: 64,
      gender: "Female",
      findings: [
        {
          period: "40s",
          condition: "Uterine fibroids",
          when: "2004",
          hospitalised: "yes",
          stayLength: "5 nights",
          procedure: "Hysterectomy",
          status: "recovered",
        },
        {
          period: "50s",
          condition: "Dengue",
          when: "",
          whenUnsure: true,
          hospitalised: "yes",
          stayLength: "4 nights",
          status: "recovered",
        },
        {
          period: "50s",
          condition: "Type 2 diabetes",
          when: "2013",
          medication: "Metformin 500 mg twice daily",
          status: "ongoing",
        },
        {
          period: "60s",
          condition: "Cataract",
          when: "2024",
          procedure: "Cataract surgery",
          notes: "Both eyes",
          status: "recovered",
        },
      ],
    },
    {
      relationship: "Son",
      name: "Kabir",
      ageYears: 9,
      gender: "Male",
      findings: [
        {
          period: "growing-up",
          condition: "Fractured left arm",
          when: "2024",
          hospitalised: "no",
          procedure: "Plaster cast",
          status: "recovered",
        },
      ],
    },
  ] satisfies SamplePerson[],
};
