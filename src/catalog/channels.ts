import type { Channel } from '../types';

/** Channels whose uploads may enter the feed. Every video is still judged on its own. */
export const CHANNELS: Channel[] = [
  { id: 'UCCWi3hpnq_Pe03nGxuS7isg', name: 'CampusX', subjects: ['ai', 'aiml'], lang: 'hinglish', whole: true },
  { id: 'UCjWY5hREA6FFYrthD0rZNIw', name: 'Krish Naik Hindi', subjects: ['ai', 'aiml'], lang: 'hinglish', whole: true },
  { id: 'UCKWaEZ-_VweaEx1j62do_vQ', name: 'IBM Technology', subjects: ['ai'], lang: 'english' },
  { id: 'UC2UXDak6o7rBm23k3Vv5dww', name: 'Tina Huang', subjects: ['ai'], lang: 'english' },
  { id: 'UCbo-KbSjJDG6JWQ_MTZ_rNA', name: 'Nick Saraev', subjects: ['ai'], lang: 'english' },
  { id: 'UCNU_lfiiWBdtULKOw6X0Dig', name: 'Krish Naik', subjects: ['ai', 'aiml'], lang: 'english' },
  { id: 'UCf9T51_FmMlfhiGpoes0yFA', name: 'Piyush Garg', subjects: ['ai'], lang: 'hinglish' },
  { id: 'UCeVMnSShP_Iviwkknt83cww', name: 'CodeWithHarry', subjects: ['ai', 'programming', 'aiml'], lang: 'hinglish' },

  { id: 'UCKjtXtjtCFhHymvpEf7jtLg', name: 'CONTROL Z', subjects: ['content'], lang: 'hinglish' },
  { id: 'UC7dKJvQ1e5LN7i3cOxpkS3Q', name: 'Devesh Sharma', subjects: ['content'], lang: 'hinglish' },
  { id: 'UCxTFPM1NYtPVk1jBwUMJcnw', name: 'DecodingYT', subjects: ['content'], lang: 'hinglish', whole: true },
  { id: 'UCLaBenjjCHwbd8tuJKouyqA', name: 'Abhay PS Rajawat', subjects: ['content'], lang: 'hinglish' },
  { id: 'UC_s0g4QdprLkyyN2MDpef7Q', name: 'Sahil Khanna', subjects: ['content', 'business'], lang: 'hinglish' },
  { id: 'UCOrS4ObeJ08FmsVG9Fwhmsg', name: 'HimanshuG', subjects: ['content'], lang: 'hinglish' },
  { id: 'UCr6hHjMNvgQxErQ1ZJV4drw', name: 'We Make Creators', subjects: ['content'], lang: 'hinglish' },
  { id: 'UCUFoQUaVRt3MVFxqwPUMLCQ', name: 'StudioBinder', subjects: ['content'], lang: 'english' },
  { id: 'UCGxjDWAN1KwrkXYVi8CXtjQ', name: 'Think Media', subjects: ['content'], lang: 'english' },
  { id: 'UCSQ6ebJE6MTrEAN_P-L-fuA', name: 'Film Booth', subjects: ['content'], lang: 'english' },
  { id: 'UCErSSa3CaP_GJxmFpdjG9Jw', name: 'Lessons from the Screenplay', subjects: ['content'], lang: 'english' },
  { id: 'UCg5WjzrwxRRUUDf7WHKPzsA', name: 'Kallaway', subjects: ['content'], lang: 'english' },
  { id: 'UC-PaZZpjgJ61wkK9yKfpe8w', name: 'Aprilynne Alter', subjects: ['content'], lang: 'english' },

  { id: 'UCNQ6FEtztATuaVhZKCY28Yw', name: 'Chai aur Code', subjects: ['programming'], lang: 'hinglish', lists: true },
  { id: 'UCCezIgC97PvUuR4_gbFUs5g', name: 'Corey Schafer', subjects: ['programming'], lang: 'english' },
  { id: 'UC4SVo0Ue36XCfOyb5Lh1viQ', name: 'Bro Code', subjects: ['programming'], lang: 'english' },
  { id: 'UC8butISFwT-Wl7EV0hUK0BQ', name: 'freeCodeCamp', subjects: ['programming', 'aiml'], lang: 'english' },
  { id: 'UC_mYaQAE6-71rjSN6CeCA-g', name: 'NeetCode', subjects: ['programming'], lang: 'english', lists: true },
  { id: 'UCh9nVJoWXmFb7sLApWGcLPQ', name: 'codebasics', subjects: ['programming', 'aiml'], lang: 'english', lists: true },

  { id: 'UCtYLUTtgS3k1Fg4y5tAhLbw', name: 'StatQuest', subjects: ['aiml'], lang: 'english' },
  { id: 'UCYO_jab_esuFRV4b17AJtAw', name: '3Blue1Brown', subjects: ['aiml'], lang: 'english', lists: true },
  { id: 'UCXUPKJO5MZQN11PqgIvyuvQ', name: 'Andrej Karpathy', subjects: ['aiml'], lang: 'english' },
  { id: 'UCcIXc5mJsHVYTZR1maL5l9w', name: 'DeepLearning.AI', subjects: ['aiml'], lang: 'english', lists: true },

  { id: 'UCBqFKDipsnzvJdt6UT0lMIg', name: 'Sandeep Maheshwari', subjects: ['business', 'communication'], lang: 'hinglish', lists: true },
  { id: 'UCcefcZRL2oaA_uBNeo5UOWg', name: 'Y Combinator', subjects: ['business'], lang: 'english' },
  { id: 'UC-b3c7kxa5vU-bnmaROgvog', name: 'The Futur', subjects: ['business'], lang: 'english' },
  { id: 'UCKZozRVHRYsYHGEyNKuhhdA', name: 'Think School', subjects: ['business'], lang: 'english' },

  { id: 'UCsUBoYj2kqgj72g6kgzGPMg', name: 'English Connection', subjects: ['communication'], lang: 'hinglish', whole: true },
  { id: 'UCV0cVX5p4nlgow146rovsaA', name: 'Public Speaking Academy', subjects: ['communication'], lang: 'hinglish', whole: true },
  { id: 'UC9CohF5QlJr3md4h9iTLzOg', name: 'POC English', subjects: ['communication'], lang: 'english', whole: true },
  { id: 'UCxJGMJbjokfnr2-s4_RXPxQ', name: 'Speak English With Vanessa', subjects: ['communication'], lang: 'english', whole: true },
  { id: 'UC9K9Wnz6t4cLnCdTzAVrXqQ', name: 'Vinh Giang', subjects: ['communication'], lang: 'english', whole: true },
  { id: 'UCie09bMB6ITYmpU3z6vv2tw', name: 'Alexander Lyon', subjects: ['communication'], lang: 'english', whole: true },
];
