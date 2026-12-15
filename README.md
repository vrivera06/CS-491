# CS-491

Individual repository for CS 491. Each project lives in its own folder.

| Folder | Project |
| --- | --- |
| [`alljscode/`](alljscode/) | JavaScript basics (`alljscode.js`): types, functions, classes, objects, arrow functions, `map`, `filter`, spread |
| [`vite-react-app/`](vite-react-app/) | Vite + React app with the default page content changed |
| [`react-router-project/`](react-router-project/) | React Router app using Bootstrap and Lottie, with an added Contact page |

## Running a project

```
node alljscode/alljscode.js

cd vite-react-app        # or react-router-project
npm install
npm run dev
```


## JUnit Testing – Factorial

This assignment demonstrates unit testing using JUnit 4 to verify a recursive factorial function.

### Equivalence Partitioning

| Test input | Expected result |
|---|---|
| -10 | IllegalArgumentException |
| 7 | 5040 |
| 58 | IllegalArgumentException |

### Boundary Value Analysis

| Test input | Expected result |
|---|---|
| -1 | IllegalArgumentException |
| 0 | 1 |
| 1 | 1 |
| 11 | 39916800 |
| 12 | 479001600 |
| 13 | IllegalArgumentException |

### Results

All 9 JUnit tests passed successfully.

### Technologies Used

- Java
- JUnit 4.13.2
- Hamcrest 1.3
- Visual Studio Code

<img width="1798" height="1101" alt="Screenshot 2026-12-14 at 22 56 41" src="https://github.com/user-attachments/assets/40e90c75-abcd-40cd-9708-e94e538b78de" />

