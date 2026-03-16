import React from 'react';

const App = () => {
  return React.createElement('div', { style: { padding: '20px', backgroundColor: '#f0f0f0' } }, 
    React.createElement('h1', null, 'Test App - Hello World'),
    React.createElement('p', null, 'This is a test to see if React is rendering.'),
    React.createElement('button', { onClick: () => alert('Button clicked!') }, 'Click Me')
  );
};

export default App;